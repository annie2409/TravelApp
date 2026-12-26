BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
  ('33000000-0000-0000-0000-000000000001','dates-owner@example.test',now(),'{"full_name":"Date Owner"}'),
  ('33000000-0000-0000-0000-000000000002','dates-outsider@example.test',now(),'{"full_name":"Outsider"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','33000000-0000-0000-0000-000000000001',true);
SELECT id AS owner_id FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"December itinerary","startDate":"2026-12-10","endDate":"2026-12-12"}') AS trip_id \gset
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,date,"dayIndex","startTime","endTime")
  VALUES ('dates-item',:'trip_id',:'owner_id','Museum','2026-12-12',0,'10:00','11:00');
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"dayIndex")
  VALUES ('dates-import',:'trip_id',:'owner_id','Imported stop',0);
SELECT set_config('test.trip_id', :'trip_id', true);
SELECT set_config('test.owner_id', :'owner_id', true);
DO $$
DECLARE tid text := current_setting('test.trip_id');
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id='dates-item' AND "dayIndex"=2 AND date::date='2026-12-12') THEN
    RAISE EXCEPTION 'Explicit calendar date did not select matching day';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id='dates-import' AND date::date='2026-12-10') THEN
    RAISE EXCEPTION 'Date-less import did not obtain a calendar date';
  END IF;
  BEGIN
    INSERT INTO public.itinerary_items("tripId","createdById",title,date)
      VALUES (tid,current_setting('test.owner_id'),'Outside','2026-12-09');
    RAISE EXCEPTION 'Out-of-range insert accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE public.itinerary_items SET date='2026-12-13' WHERE id='dates-item';
    RAISE EXCEPTION 'Out-of-range date edit accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    PERFORM public.reorder_itinerary('[{"id":"dates-item","order":0,"dayIndex":3}]');
    RAISE EXCEPTION 'Out-of-range reorder accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.itinerary_items SET "dayIndex"=1 WHERE id='dates-item';
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id='dates-item' AND date::date='2026-12-11') THEN
    RAISE EXCEPTION 'Moving trip day left a stale calendar date';
  END IF;
  UPDATE public.itinerary_items SET date='2026-12-12' WHERE id='dates-item';
  UPDATE public.trips SET "startDate"='2027-02-03',"endDate"='2027-02-05' WHERE id=tid;
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id='dates-item' AND date::date='2027-02-05' AND "dayIndex"=2 AND "startTime"='10:00') THEN
    RAISE EXCEPTION 'Trip move did not preserve relative day and wall-clock time';
  END IF;
  BEGIN
    UPDATE public.trips SET "endDate"='2027-02-04' WHERE id=tid;
    RAISE EXCEPTION 'Trip shortening stranded an activity';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM public.trips WHERE id=tid AND "endDate"::date='2027-02-05') THEN
    RAISE EXCEPTION 'Rejected range update was not atomic';
  END IF;
  BEGIN
    UPDATE public.trips SET "endDate"='2027-02-02' WHERE id=tid;
    RAISE EXCEPTION 'Reversed range accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SELECT public.create_trip('{"name":"Undated draft"}') AS draft_id \gset
SELECT set_config('test.draft_id', :'draft_id', true);
INSERT INTO public.itinerary_items(id,"tripId","createdById",title,"dayIndex") VALUES
  ('draft-stop',:'draft_id',:'owner_id','Draft stop',0);
DO $$
DECLARE tid text := current_setting('test.draft_id');
BEGIN
  BEGIN
    UPDATE public.itinerary_items SET date='2027-01-01' WHERE id='draft-stop';
    RAISE EXCEPTION 'Explicit date accepted on an undated trip';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.trips SET "startDate"='2027-01-01',"endDate"='2027-01-01' WHERE id=tid;
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id='draft-stop' AND date::date='2027-01-01') THEN
    RAISE EXCEPTION 'Single-day range failed to schedule draft';
  END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','33000000-0000-0000-0000-000000000002',true);
SELECT * FROM public.my_profile();
DO $$
BEGIN
  UPDATE public.trips SET "startDate"='2027-05-01',"endDate"='2027-05-03' WHERE id=current_setting('test.trip_id');
  IF FOUND THEN RAISE EXCEPTION 'Non-member edited trip dates'; END IF;
END $$;
ROLLBACK;
