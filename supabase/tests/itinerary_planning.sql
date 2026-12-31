BEGIN;
INSERT INTO auth.users(id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('99000000-0000-0000-0000-000000000111', 'copy-owner@example.test', now(), '{"full_name":"Planner"}'),
  ('99000000-0000-0000-0000-000000000112', 'copy-reader@example.test', now(), '{"full_name":"Reader"}');
DO $$ BEGIN
  IF has_function_privilege('anon', 'public.copy_itinerary(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous copy allowed';
  END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','99000000-0000-0000-0000-000000000111',true);
SELECT id AS owner FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Tokyo","startDate":"2027-04-01","endDate":"2027-04-02"}') AS source \gset
UPDATE public.trips SET "defaultTransportMode" = 'Walking' WHERE id = :'source';
SELECT set_config('test.source',id,true), set_config('test.share',"shareToken",true)
  FROM public.trips WHERE id = :'source';
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"dayIndex","order","startTime",budget,"budgetCurrency",status) VALUES
  ('transfer-a', :'source', :'owner', 'Station', 1, 0, '12:30', 20, 'USD', 'Completed'),
  ('transfer-b', :'source', :'owner', 'Museum', 1, 1, '14:00', null, null, 'Planned');
UPDATE public.itinerary_items SET "travelMinutes" = 25, "travelKind" = 'Train', "travelToId" = 'transfer-b' WHERE id = 'transfer-a';
DO $$
DECLARE tid text;
BEGIN
  BEGIN
    UPDATE public.itinerary_items SET "travelMinutes" = -1 WHERE id = 'transfer-a';
    RAISE EXCEPTION 'Invalid travel time accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.itinerary_items SET "travelToId" = NULL WHERE id = 'transfer-a';
    RAISE EXCEPTION 'Orphan travel time accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  tid := public.copy_itinerary(current_setting('test.source'));
  IF NOT EXISTS (SELECT FROM public.itinerary_items WHERE "tripId" = tid AND budget = 20 AND "budgetCurrency" = 'USD')
    THEN RAISE EXCEPTION 'Member budget missing'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','99000000-0000-0000-0000-000000000112',true);
SELECT * FROM public.my_profile();
DO $$
DECLARE tid text; preview jsonb;
BEGIN
  preview := public.get_shared_trip(current_setting('test.share')) -> 'itineraryItems' -> 0;
  IF (preview ->> 'travelKind') IS DISTINCT FROM 'Train' OR (preview ->> 'travelMinutes') IS DISTINCT FROM '25'
    OR (preview ->> 'transportMode') IS DISTINCT FROM 'Walking' OR preview ?| ARRAY['budget', 'budgetCurrency', 'createdById'] THEN
    RAISE EXCEPTION 'Shared preview wrong or leaked private fields';
  END IF;
  UPDATE public.itinerary_items SET "travelMinutes" = 0 WHERE id = 'transfer-a';
  IF FOUND THEN RAISE EXCEPTION 'Nonmember updated source'; END IF;
  BEGIN
    PERFORM public.copy_itinerary(current_setting('test.source'), 'invalid');
    RAISE EXCEPTION 'Nonmember copied without a valid link';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  tid := public.copy_itinerary(current_setting('test.source'),current_setting('test.share'));
  IF public.is_trip_member(current_setting('test.source')) OR NOT EXISTS (
    SELECT FROM public.trips WHERE id = tid AND "ownerId" = public.app_user_id()
      AND "shareToken" <> current_setting('test.share') AND "defaultTransportMode" = 'Walking'
  ) OR (SELECT count(*) FROM public.trip_members WHERE "tripId" = tid) <> 1 THEN RAISE EXCEPTION 'Copy access incorrect'; END IF;
  IF (SELECT count(*) FROM public.itinerary_items WHERE "tripId" = tid) <> 2 OR EXISTS (
    SELECT FROM public.itinerary_items WHERE "tripId" = tid AND (budget IS NOT NULL OR "budgetCurrency" IS NOT NULL
      OR status <> 'Planned' OR "createdById" <> public.app_user_id())
  ) THEN RAISE EXCEPTION 'Private fields or state leaked'; END IF;
  IF NOT EXISTS (SELECT FROM public.itinerary_items a JOIN public.itinerary_items b ON b.id = a."travelToId"
    WHERE a."tripId" = tid AND b."tripId" = tid AND a."travelMinutes" = 25 AND a."travelKind" = 'Train'
    AND a.date::date = '2027-04-02' AND a."startTime" = '12:30' AND b.title = 'Museum')
    THEN RAISE EXCEPTION 'Transfer or dates lost'; END IF;
END $$;
ROLLBACK;
