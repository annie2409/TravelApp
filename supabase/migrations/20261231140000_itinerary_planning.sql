-- An override is specific to one ordered pair. Moving the stops apart deactivates it.
ALTER TABLE public.itinerary_items
  ADD COLUMN "travelMinutes" integer,
  ADD COLUMN "travelToId" text,
  ADD COLUMN "travelKind" text,
  ADD CONSTRAINT itinerary_transfer CHECK (
    ("travelMinutes" IS NULL AND "travelToId" IS NULL AND "travelKind" IS NULL)
    OR ("travelMinutes" IS NOT NULL AND "travelMinutes" BETWEEN 0 AND 1440
      AND "travelToId" IS NOT NULL AND length("travelToId") BETWEEN 1 AND 200 AND "travelToId" <> id
      AND ("travelKind" IS NULL OR "travelKind" IN ('Flight','Train','Bus','Ferry','Custom')))
  );
GRANT UPDATE("travelMinutes","travelToId","travelKind") ON public.itinerary_items TO authenticated;

-- A valid read-only link allows copying only the plan. Never join the source trip.
CREATE FUNCTION public.copy_itinerary(source_id text, share_token text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid text := public.app_user_id();
  src public.trips;
  new_trip text;
  member boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO src FROM public.trips WHERE id = source_id FOR SHARE;
  member := public.is_trip_member(source_id) IS TRUE;
  IF src.id IS NULL OR (NOT member AND (nullif(trim(share_token), '') IS NULL
      OR src."shareToken" IS DISTINCT FROM trim(share_token))) THEN
    RAISE EXCEPTION 'Trip unavailable' USING ERRCODE='42501';
  END IF;

  new_trip := public.create_trip(jsonb_build_object(
    'name', src.name || ' (copy)', 'destination', src.destination,
    'description', src.description, 'coverImage', src."coverImage",
    'startDate', src."startDate", 'endDate', src."endDate"));
  UPDATE public.trips SET "defaultTransportMode" = src."defaultTransportMode" WHERE id = new_trip;

  -- Generate new IDs before linking copied transfers. Never carry a pointer to an old stop.
  WITH stops AS MATERIALIZED (
    SELECT i.*, gen_random_uuid()::text AS new_id FROM public.itinerary_items i WHERE i."tripId" = source_id
  )
  INSERT INTO public.itinerary_items (
    id, "tripId", "createdById", title, location, lat, lng, "placeId", "dayIndex", "order",
    "startTime", "endTime", "timeZone", "timeZoneManual", notes, category, status, budget,
    "budgetCurrency", "transportMode", "travelToId", "travelMinutes", "travelKind"
  )
  SELECT a.new_id, new_trip, uid, a.title, a.location, a.lat, a.lng, a."placeId", a."dayIndex", a."order",
    a."startTime", a."endTime", a."timeZone", a."timeZoneManual", a.notes, a.category, 'Planned',
    CASE WHEN member THEN a.budget END, CASE WHEN member THEN a."budgetCurrency" END,
    a."transportMode", b.new_id, CASE WHEN b.new_id IS NOT NULL THEN a."travelMinutes" END,
    CASE WHEN b.new_id IS NOT NULL THEN a."travelKind" END
  FROM stops a LEFT JOIN stops b ON a."travelToId" = b.id;
  RETURN new_trip;
END $$;
REVOKE ALL ON FUNCTION public.copy_itinerary(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.copy_itinerary(text, text) TO authenticated;

-- Preview the shared plan in trip order, including the effective mode. Keep the field
-- allowlist explicit so budgets, user IDs and membership credentials stay private.
CREATE OR REPLACE FUNCTION public.get_shared_trip(share_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  t public.trips;
  uid text := public.app_user_id();
  is_member boolean := false;
  req_status text := NULL;
  owner_name text;
  member_count integer;
  items_json jsonb;
BEGIN
  IF share_token IS NULL OR length(trim(share_token)) = 0 THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  SELECT * INTO t
  FROM public.trips
  WHERE "shareToken" = trim(share_token);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  IF uid IS NOT NULL THEN
    is_member := public.is_trip_member(t.id);
    SELECT r.status INTO req_status
    FROM public.trip_join_requests r
    WHERE r."tripId" = t.id AND r."userId" = uid;
  END IF;

  SELECT u.name INTO owner_name
  FROM public.users u
  WHERE u.id = t."ownerId";

  SELECT count(*)::integer INTO member_count
  FROM public.trip_members m
  WHERE m."tripId" = t.id;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'tripId', i."tripId",
        'title', i.title,
        'location', i.location,
        'lat', i.lat,
        'lng', i.lng,
        'placeId', i."placeId",
        'date', i.date,
        'startTime', i."startTime",
        'endTime', i."endTime",
        'timeZone', i."timeZone",
        'timeZoneManual', i."timeZoneManual",
        'notes', i.notes,
        'order', i."order",
        'dayIndex', i."dayIndex",
        'category', i.category,
        'status', i.status,
        'transportMode', coalesce(i."transportMode", t."defaultTransportMode"),
        'travelToId', dest.id,
        'travelKind', CASE WHEN dest.id IS NOT NULL THEN i."travelKind" END,
        'travelMinutes', CASE WHEN dest.id IS NOT NULL THEN i."travelMinutes" END
      )
      ORDER BY i."dayIndex" ASC, i."order" ASC, i."createdAt" ASC
    ),
    '[]'::jsonb
  ) INTO items_json
  FROM public.itinerary_items i
  LEFT JOIN public.itinerary_items dest ON dest.id = i."travelToId" AND dest."tripId" = t.id
  WHERE i."tripId" = t.id;

  RETURN jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'description', t.description,
    'destination', t.destination,
    'startDate', t."startDate",
    'endDate', t."endDate",
    'coverImage', t."coverImage",
    'ownerName', coalesce(owner_name, 'Trip organizer'),
    'memberCount', greatest(coalesce(member_count, 1), 1),
    'isMember', is_member,
    'requestStatus', req_status,
    'itineraryItems', items_json
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trip(text) TO anon, authenticated;
