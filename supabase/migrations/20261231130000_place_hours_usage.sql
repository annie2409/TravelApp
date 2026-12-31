BEGIN;

-- Count attempts only. No trip identifiers, place IDs or provider content.
CREATE TABLE public.place_hours_usage (
  usage_date date NOT NULL,
  user_id text NOT NULL,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 60),
  PRIMARY KEY (usage_date, user_id)
);
ALTER TABLE public.place_hours_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_hours_usage FROM PUBLIC, anon, authenticated;

-- The API calls this with the user's JWT, never with a privileged server key.
CREATE FUNCTION public.reserve_place_hours(trip_id text, place_ids text[])
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid text := public.app_user_id();
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  remaining integer;
  allowed_ids text[];
BEGIN
  IF uid IS NULL OR NOT public.is_trip_member(trip_id) THEN
    RAISE EXCEPTION 'Trip membership required' USING ERRCODE = '42501';
  END IF;
  IF cardinality(place_ids) NOT BETWEEN 1 AND 24 OR place_ids IS NULL THEN
    RAISE EXCEPTION 'Invalid batch' USING ERRCODE = '22023';
  END IF;

  -- Serialize reservations across clients and App Hosting instances, before any paid calls.
  PERFORM pg_advisory_xact_lock(710431, 1);
  SELECT least(900 - coalesce(sum(attempts), 0),
               60 - coalesce(sum(attempts) FILTER (WHERE usage_date = today AND user_id = uid), 0))
    INTO remaining
    FROM public.place_hours_usage
    WHERE usage_date BETWEEN date_trunc('month', today::timestamp)::date AND today;

  SELECT ARRAY(
    SELECT candidate FROM unnest(place_ids) WITH ORDINALITY requested(candidate, position)
    WHERE candidate ~ '^[a-zA-Z0-9_-]{10,255}$' AND (
      EXISTS (SELECT FROM public.itinerary_items i WHERE i."tripId" = trip_id AND i."placeId" = candidate)
      OR EXISTS (SELECT FROM public.places p WHERE p."userId" = uid AND p."googlePlaceId" = candidate)
    )
    GROUP BY candidate ORDER BY min(position) LIMIT greatest(0, remaining)
  ) INTO allowed_ids;
  IF cardinality(allowed_ids) > 0 THEN
    INSERT INTO public.place_hours_usage VALUES (today, uid, cardinality(allowed_ids))
    ON CONFLICT (usage_date, user_id) DO UPDATE SET attempts = place_hours_usage.attempts + excluded.attempts;
  END IF;
  RETURN allowed_ids;
END $$;

REVOKE ALL ON FUNCTION public.reserve_place_hours(text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_place_hours(text, text[]) TO authenticated;
COMMIT;
