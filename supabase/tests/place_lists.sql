-- Place list ownership isolation.
BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('20000000-0000-0000-0000-000000000001','lister@example.test',now(),'{}'),
 ('20000000-0000-0000-0000-000000000002','other@example.test',now(),'{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
SELECT id AS owner FROM public.my_profile() \gset
SELECT public.ensure_want_to_go_list() AS want_list \gset
SELECT public.save_place('{"name":"Shibuya Crossing","lat":35.6595,"lng":139.7004}') AS place_id \gset
SELECT set_config('test.want_list',:'want_list',true);
SELECT set_config('test.place_id',:'place_id',true);
INSERT INTO public.place_list_items("listId","placeId") VALUES(:'want_list',:'place_id');
INSERT INTO public.place_lists("userId",name) VALUES(:'owner','Tokyo food') RETURNING id AS food_list \gset
INSERT INTO public.place_list_items("listId","placeId") VALUES(:'food_list',:'place_id');

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
SELECT * FROM public.my_profile();
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.place_lists) THEN RAISE EXCEPTION 'Cross-user place_lists leak'; END IF;
  IF EXISTS(SELECT 1 FROM public.place_list_items) THEN RAISE EXCEPTION 'Cross-user list items leak'; END IF;
  BEGIN
    INSERT INTO public.place_list_items("listId","placeId")
    VALUES(current_setting('test.want_list'), current_setting('test.place_id'));
    RAISE EXCEPTION 'Cross-user list insert allowed';
  EXCEPTION WHEN insufficient_privilege OR foreign_key_violation OR check_violation THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.place_lists) <> 2 THEN RAISE EXCEPTION 'Expected 2 lists'; END IF;
  IF (SELECT count(*) FROM public.place_list_items) <> 2 THEN RAISE EXCEPTION 'Expected 2 memberships'; END IF;
  IF public.ensure_want_to_go_list() <> current_setting('test.want_list') THEN
    RAISE EXCEPTION 'Want to go list not idempotent';
  END IF;
END $$;
RESET ROLE;
ROLLBACK;
