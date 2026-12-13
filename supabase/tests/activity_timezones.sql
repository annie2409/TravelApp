-- Run on a disposable migrated PostgreSQL database. All test data rolls back.
BEGIN;

INSERT INTO auth.users(id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('30000000-0000-0000-0000-000000000001', 'tz-owner@example.test', now(), '{"full_name":"Tokyo Planner"}'),
  ('30000000-0000-0000-0000-000000000002', 'tz-outsider@example.test', now(), '{"full_name":"Non Member"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000001', true);
SELECT id AS owner_id FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Tokyo Spring","destination":"Tokyo, Japan","startDate":"2026-04-01","endDate":"2026-04-05"}') AS trip_id \gset
SELECT "shareToken" AS share_token FROM public.trips WHERE id = :'trip_id' \gset

INSERT INTO public.itinerary_items(
  id, "tripId", "createdById", title, location, lat, lng, "dayIndex", "order",
  "startTime", "endTime", "timeZone", "timeZoneManual"
)
VALUES (
  'tz-stop-1', :'trip_id', :'owner_id', 'Senso-ji Morning', 'Asakusa, Tokyo',
  35.7148, 139.7967, 0, 0, '09:00', '11:00', 'Asia/Tokyo', false
);

SELECT set_config('test.trip_id', :'trip_id', true);
SELECT set_config('test.share_token', :'share_token', true);

-- 1. Authorized member can update timeZone and timeZoneManual, and shared trip exposes them safely.
DO $$
DECLARE
  tz_val text;
  tz_manual boolean;
  shared jsonb;
BEGIN
  UPDATE public.itinerary_items
  SET "timeZone" = 'America/New_York', "timeZoneManual" = true
  WHERE id = 'tz-stop-1';

  SELECT "timeZone", "timeZoneManual"
  INTO tz_val, tz_manual
  FROM public.itinerary_items
  WHERE id = 'tz-stop-1';

  IF tz_val <> 'America/New_York' OR tz_manual IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Expected updated timeZone/timeZoneManual, got % / %', tz_val, tz_manual;
  END IF;

  shared := public.get_shared_trip(current_setting('test.share_token'));
  IF (shared->'itineraryItems'->0->>'timeZone') <> 'America/New_York'
     OR (shared->'itineraryItems'->0->>'timeZoneManual')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'get_shared_trip did not include activity timeZone metadata: %', shared;
  END IF;
END $$;

-- 2. Non-member cannot read or update itinerary_items timeZone.
SELECT set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000002', true);
SELECT * FROM public.my_profile();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'tz-stop-1') THEN
    RAISE EXCEPTION 'Non-member read private itinerary item';
  END IF;

  UPDATE public.itinerary_items
  SET "timeZone" = 'UTC', "timeZoneManual" = true
  WHERE id = 'tz-stop-1';

  IF FOUND THEN
    RAISE EXCEPTION 'Non-member updated private itinerary item timeZone';
  END IF;
END $$;

ROLLBACK;
