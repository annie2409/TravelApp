BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('30000000-0000-0000-0000-000000000001','photo-owner@example.test',now(),'{}'),
 ('30000000-0000-0000-0000-000000000002','photo-requester@example.test',now(),'{}'),
 ('30000000-0000-0000-0000-000000000003','photo-unverified@example.test',NULL,'{}');

-- One red pixel, encoded as a JPEG.
SELECT set_config('test.jpeg','/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABgj/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABykX//Z',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
SELECT * FROM public.my_profile();
SELECT public.create_trip('{"name":"Photos"}') AS trip_id \gset
SELECT "inviteCode" AS code, "shareToken" AS token FROM public.trips WHERE id=:'trip_id' \gset

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
SELECT set_config('test.photo',split_part(avatar,':',2),true)
FROM public.save_profile_photo('Traveler',current_setting('test.jpeg'));
DO $$
DECLARE photo uuid := current_setting('test.photo')::uuid;
BEGIN
  IF public.read_profile_photo(photo) IS DISTINCT FROM current_setting('test.jpeg') THEN
    RAISE EXCEPTION 'Owner cannot read saved JPEG';
  END IF;
  BEGIN
    PERFORM public.save_profile_photo('Changed','aGVsbG8=');
    RAISE EXCEPTION 'Non-JPEG accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    PERFORM public.save_profile_photo('Changed',repeat('A',174765));
    RAISE EXCEPTION 'Oversized image accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.save_profile_photo(' ',NULL);
    RAISE EXCEPTION 'Invalid name accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE public.users SET avatar='https://example.test/file' WHERE id=public.app_user_id();
    RAISE EXCEPTION 'Direct avatar overwrite allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.users SET name='New name', avatar='photo:' || photo::text WHERE id=public.app_user_id();
  IF NOT EXISTS (SELECT 1 FROM public.my_profile() WHERE name='New name' AND avatar='photo:' || photo::text)
    OR public.read_profile_photo(photo) IS NULL THEN RAISE EXCEPTION 'Photo lost after failed save or rename'; END IF;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN
    PERFORM public.read_profile_photo(current_setting('test.photo')::uuid);
    RAISE EXCEPTION 'Anonymous photo read allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
DO $$ BEGIN
  BEGIN
    PERFORM public.save_profile_photo('Unverified',current_setting('test.jpeg'));
    RAISE EXCEPTION 'Unverified upload allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF public.read_profile_photo(current_setting('test.photo')::uuid) IS NOT NULL THEN
    RAISE EXCEPTION 'Unrelated user could read photo by ID';
  END IF;
  BEGIN
    DELETE FROM public.profile_photos;
    RAISE EXCEPTION 'Direct photo deletion allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
SELECT public.request_to_join_trip(:'token','Hello')->>'requestId' AS request_id \gset
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF public.read_profile_photo(current_setting('test.photo')::uuid) IS NULL THEN
    RAISE EXCEPTION 'Pending requester photo hidden from reviewer';
  END IF;
END $$;
SELECT public.respond_trip_join_request(:'request_id','DECLINE');
DO $$ BEGIN
  IF public.read_profile_photo(current_setting('test.photo')::uuid) IS NOT NULL THEN
    RAISE EXCEPTION 'Photo still visible after decline';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
SELECT public.join_trip(:'code');
SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF public.read_profile_photo(current_setting('test.photo')::uuid) IS NULL THEN
    RAISE EXCEPTION 'Trip member cannot read photo';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
DO $$
DECLARE replacement uuid;
BEGIN
  SELECT split_part(avatar,':',2)::uuid INTO replacement
    FROM public.save_profile_photo('Traveler',current_setting('test.jpeg'));
  IF public.read_profile_photo(current_setting('test.photo')::uuid) IS NOT NULL
    OR public.read_profile_photo(replacement) IS NULL THEN RAISE EXCEPTION 'Replacement failed'; END IF;
  PERFORM public.save_profile_photo('Traveler',NULL);
  IF public.read_profile_photo(replacement) IS NOT NULL OR (SELECT avatar FROM public.my_profile()) IS NOT NULL
    THEN RAISE EXCEPTION 'Removal failed'; END IF;
END $$;
ROLLBACK;
