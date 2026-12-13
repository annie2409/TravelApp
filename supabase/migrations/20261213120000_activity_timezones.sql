-- Location-aware activity IANA timezone and manual override flag.
BEGIN;

ALTER TABLE public.itinerary_items
  ADD COLUMN IF NOT EXISTS "timeZone" text
    CHECK ("timeZone" IS NULL OR (char_length(trim("timeZone")) BETWEEN 1 AND 120)),
  ADD COLUMN IF NOT EXISTS "timeZoneManual" boolean NOT NULL DEFAULT false;

GRANT UPDATE ("timeZone", "timeZoneManual") ON public.itinerary_items TO authenticated;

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
        'transportMode', i."transportMode"
      )
      ORDER BY i."dayIndex" ASC, i."order" ASC, i."createdAt" ASC
    ),
    '[]'::jsonb
  ) INTO items_json
  FROM public.itinerary_items i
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

COMMIT;
