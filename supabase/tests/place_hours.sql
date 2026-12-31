BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('10000000-0000-0000-0000-000000000001','planner@example.test',now(),'{}'),
 ('10000000-0000-0000-0000-000000000002','stranger@example.test',now(),'{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
SELECT id AS owner FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Hours trip"}') AS trip \gset
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"placeId") VALUES
  ('a',:'trip',:'owner','Gallery','ChIJGallery'), ('b',:'trip',:'owner','Park','ChIJCityPark');
SELECT set_config('test.trip',:'trip',true);
DO $$ BEGIN
  IF has_function_privilege('anon','public.reserve_place_hours(text,text[])','EXECUTE')
    OR has_table_privilege('authenticated','public.place_hours_usage','SELECT,INSERT,UPDATE,DELETE')
    OR has_table_privilege('anon','public.place_hours_usage','SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Usage counters exposed';
  END IF;
  IF public.reserve_place_hours(current_setting('test.trip'),
      ARRAY['ChIJGallery','ChIJGallery','ChIJOtherPlace']) <> ARRAY['ChIJGallery'] THEN
    RAISE EXCEPTION 'Duplicate or unrelated place charged';
  END IF;
  BEGIN
    PERFORM public.reserve_place_hours(current_setting('test.trip'),array_fill('ChIJGallery'::text,ARRAY[25]));
    RAISE EXCEPTION 'Oversized request allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
SELECT * FROM public.my_profile();
DO $$ BEGIN
  BEGIN
    PERFORM public.reserve_place_hours(current_setting('test.trip'),ARRAY['ChIJGallery']);
    RAISE EXCEPTION 'Non-member allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
DO $$ DECLARE
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  trip text := current_setting('test.trip');
  ids text[] := ARRAY['ChIJGallery','ChIJCityPark'];
BEGIN
  IF (SELECT sum(attempts) FROM public.place_hours_usage) IS DISTINCT FROM 1::bigint THEN
    RAISE EXCEPTION 'Unexpected reservation count';
  END IF;
  UPDATE public.place_hours_usage SET attempts = 59;
  IF public.reserve_place_hours(trip,ids) <> ids[1:1] OR cardinality(public.reserve_place_hours(trip,ids)) <> 0 THEN
    RAISE EXCEPTION 'User daily limit failed';
  END IF;
  UPDATE public.place_hours_usage SET attempts = 59, user_id = 'other';
  INSERT INTO public.place_hours_usage SELECT today, 'member' || n, 60 FROM generate_series(1,14) n;
  INSERT INTO public.place_hours_usage VALUES (today - 32,'last month',60);
  IF public.reserve_place_hours(trip,ids) <> ids[1:1] OR cardinality(public.reserve_place_hours(trip,ids)) <> 0 THEN
    RAISE EXCEPTION 'Monthly budget failed';
  END IF;
END $$;
ROLLBACK;
