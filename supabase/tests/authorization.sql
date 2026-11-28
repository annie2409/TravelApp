-- Run after migrations against a disposable database. All test data rolls back.
BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('00000000-0000-0000-0000-000000000001','owner@example.test',now(),'{}'),
 ('00000000-0000-0000-0000-000000000002','member@example.test',now(),'{}'),
 ('00000000-0000-0000-0000-000000000003','outsider@example.test',now(),'{}'),
 ('00000000-0000-0000-0000-000000000004','unverified@example.test',NULL,'{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
SELECT * FROM public.my_profile();
SELECT public.create_trip('{"name":"Security test trip"}') AS trip_id \gset
SELECT "inviteCode" AS invite_code,"ownerId" AS owner_id FROM public.trips WHERE id=:'trip_id' \gset
INSERT INTO public.itinerary_items(id,"tripId","createdById",title) VALUES('test-item',:'trip_id',:'owner_id','First stop');
INSERT INTO public.suggestions("tripId","userId",title) VALUES(:'trip_id',:'owner_id','Visit museum') RETURNING id AS suggestion_id \gset
SELECT set_config('test.suggestion_id',:'suggestion_id',true);
SELECT set_config('test.trip_id',:'trip_id',true);
SELECT public.save_place('{"name":"Private place","tags":["food","food","cafe"],"lat":25.0123,"lng":121.5678}') AS place_id \gset
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
SELECT * FROM public.my_profile();
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.trips) OR EXISTS(SELECT 1 FROM public.itinerary_items) OR EXISTS(SELECT 1 FROM public.users WHERE email='owner@example.test') OR EXISTS(SELECT 1 FROM public.places) THEN RAISE EXCEPTION 'Cross-user data leak'; END IF;
  BEGIN
    INSERT INTO public.messages("tripId","userId",content) VALUES(current_setting('test.trip_id'),public.app_user_id(),'intrusion');
    RAISE EXCEPTION 'Unauthorized chat allowed';
  EXCEPTION WHEN insufficient_privilege OR not_null_violation THEN NULL; END;
  BEGIN
    PERFORM public.cast_vote(current_setting('test.suggestion_id'),1);
    RAISE EXCEPTION 'Unauthorized vote allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.reorder_itinerary('[{"id":"test-item","order":9,"dayIndex":9}]');
    RAISE EXCEPTION 'Unauthorized reorder allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.ensure_profile();
    RAISE EXCEPTION 'Internal profile helper exposed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM "passwordHash" FROM public.users;
    RAISE EXCEPTION 'Password hashes exposed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
SELECT * FROM public.my_profile();
SELECT public.join_trip(:'invite_code');
SELECT public.cast_vote(current_setting('test.suggestion_id'),1);
DO $$ BEGIN
  IF (SELECT score FROM public.suggestions WHERE id=current_setting('test.suggestion_id'))<>1 THEN RAISE EXCEPTION 'Vote total incorrect'; END IF;
  UPDATE public.itinerary_items SET title='Member edited' WHERE id='test-item';
  IF NOT FOUND THEN RAISE EXCEPTION 'Authorized edit blocked'; END IF;
  DELETE FROM public.trips WHERE name='Security test trip';
  IF FOUND THEN RAISE EXCEPTION 'Non-owner deleted trip'; END IF;
  BEGIN
    UPDATE public.trips SET "ownerId"=public.app_user_id();
    RAISE EXCEPTION 'Ownership reassignment allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.suggestions SET score=999;
    RAISE EXCEPTION 'Score tampering allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.cast_vote(current_setting('test.suggestion_id'),0);
    RAISE EXCEPTION 'Invalid vote accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Invalid vote' THEN RAISE; END IF; END;
END $$;
SELECT public.cast_vote(current_setting('test.suggestion_id'),1);
DO $$ BEGIN
  IF (SELECT score FROM public.suggestions WHERE id=current_setting('test.suggestion_id'))<>0 THEN RAISE EXCEPTION 'Vote toggle failed'; END IF;
END $$;
SELECT public.cast_vote(current_setting('test.suggestion_id'),-1);
SELECT public.cast_vote(current_setting('test.suggestion_id'),1);
DO $$ BEGIN
  IF (SELECT score FROM public.suggestions WHERE id=current_setting('test.suggestion_id'))<>1 THEN RAISE EXCEPTION 'Vote change failed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
DO $$ BEGIN
  BEGIN
    PERFORM public.my_profile();
    RAISE EXCEPTION 'Unverified account claimed a profile';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.notifications WHERE type='MEMBER_JOINED') THEN RAISE EXCEPTION 'Membership notification missing'; END IF;
  IF (SELECT count(*) FROM public.place_tags)<>2 THEN RAISE EXCEPTION 'Tags did not deduplicate'; END IF;
END $$;
ROLLBACK;
