BEGIN;
INSERT INTO auth.users(id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('99000000-0000-0000-0000-000000000101', 'mode-owner@example.test', now(), '{"full_name":"Planner"}'),
  ('99000000-0000-0000-0000-000000000102', 'mode-outsider@example.test', now(), '{"full_name":"Nonmember"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '99000000-0000-0000-0000-000000000101', true);
SELECT id AS owner FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Trip transport","destination":"Tokyo"}') AS trip_id \gset
SELECT set_config('test.trip_id', :'trip_id', true);
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"dayIndex","order")
  VALUES ('mode-inherit', :'trip_id', :'owner', 'Museum', 0, 0);
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"dayIndex","order","transportMode")
  VALUES ('mode-explicit', :'trip_id', :'owner', 'Park', 0, 1, 'Walking');
DO $$
BEGIN
  UPDATE public.trips SET "defaultTransportMode" = 'Cycling'
    WHERE id = current_setting('test.trip_id') AND "defaultTransportMode" = 'Driving';
  IF NOT FOUND THEN RAISE EXCEPTION 'Member could not change default'; END IF;
  IF NOT EXISTS (SELECT FROM public.itinerary_items WHERE id = 'mode-inherit' AND "transportMode" IS NULL)
    OR NOT EXISTS (SELECT FROM public.itinerary_items WHERE id = 'mode-explicit' AND "transportMode" = 'Walking')
    THEN RAISE EXCEPTION 'Trip update altered an activity mode'; END IF;
  BEGIN
    UPDATE public.trips SET "defaultTransportMode" = 'unknown' WHERE id = current_setting('test.trip_id');
    RAISE EXCEPTION 'Invalid mode accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE public.itinerary_items SET "transportMode" = NULL WHERE id = 'mode-explicit';
  IF NOT FOUND THEN RAISE EXCEPTION 'Could not clear override'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub', '99000000-0000-0000-0000-000000000102', true);
SELECT * FROM public.my_profile();
DO $$
BEGIN
  UPDATE public.trips SET "defaultTransportMode" = 'Walking' WHERE id = current_setting('test.trip_id');
  IF FOUND THEN RAISE EXCEPTION 'Outsider changed trip default'; END IF;
  IF EXISTS (SELECT FROM public.trips WHERE id = current_setting('test.trip_id'))
    THEN RAISE EXCEPTION 'Outsider read trip default'; END IF;
END $$;
ROLLBACK;
