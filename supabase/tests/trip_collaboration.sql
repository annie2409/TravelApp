-- Run on a disposable migrated PostgreSQL database.
BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('10000000-0000-0000-0000-000000000001','planner@example.test',now(),'{}'),
 ('10000000-0000-0000-0000-000000000002','friend@example.test',now(),'{}'),
 ('10000000-0000-0000-0000-000000000003','stranger@example.test',now(),'{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
SELECT id AS owner FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Collaborative trip"}') AS trip \gset
SELECT "inviteCode" AS invite FROM public.trips WHERE id=:'trip' \gset
INSERT INTO public.itinerary_items(id,"tripId","createdById",title) VALUES('collab-item',:'trip',:'owner','Museum');
SELECT set_config('test.trip',:'trip',true);
SELECT set_config('test.owner',:'owner',true);
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
SELECT id AS member FROM public.my_profile() \gset
SELECT public.join_trip(:'invite');
INSERT INTO public.suggestions("tripId","userId",title) VALUES(:'trip',:'member','Try ramen') RETURNING id AS suggestion \gset
INSERT INTO public.trip_comments("tripId","itemId",content) VALUES(:'trip','collab-item','Meet at the entrance');
INSERT INTO public.trip_comments("tripId","suggestionId",content) VALUES(:'trip',:'suggestion','Good idea!');
UPDATE public.itinerary_items SET title='Art Museum' WHERE id='collab-item';
UPDATE public.itinerary_items SET title='Art Museum' WHERE id='collab-item';
UPDATE public.trips SET description='Updated details' WHERE id=:'trip';
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.notifications) THEN RAISE EXCEPTION 'Actor received own notifications'; END IF;
  IF EXISTS(SELECT 1 FROM public.unread_trip_comments(current_setting('test.trip'))) THEN
    RAISE EXCEPTION 'Own comments counted as unread';
  END IF;
  IF (SELECT count(*) FROM public.trip_comment_counts(current_setting('test.trip')) WHERE total = 1 AND unread = 0) <> 2 THEN
    RAISE EXCEPTION 'Own comments missing from thread totals';
  END IF;
  BEGIN
    INSERT INTO public.trip_comments("tripId","itemId","userId",content)
      VALUES(current_setting('test.trip'),'collab-item',current_setting('test.owner'),'Forged author');
    RAISE EXCEPTION 'Allowed author forgery';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
SELECT * FROM public.my_profile();
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.unread_trip_comments(current_setting('test.trip'))) THEN
    RAISE EXCEPTION 'Non-member saw unread counts';
  END IF;
  IF EXISTS(SELECT 1 FROM public.trip_comment_counts(current_setting('test.trip')))
    OR has_function_privilege('anon', 'public.trip_comment_counts(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Thread counts exposed outside the trip';
  END IF;
  IF EXISTS(SELECT 1 FROM public.trip_comments) OR EXISTS(SELECT 1 FROM public.notifications) THEN
    RAISE EXCEPTION 'Non-member saw private content';
  END IF;
  BEGIN
    INSERT INTO public.trip_comments("tripId","itemId",content) VALUES(current_setting('test.trip'),'collab-item','Unauthorized');
    RAISE EXCEPTION 'Non-member comment accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT public.create_trip('{"name":"Other trip"}') AS other_trip \gset
SELECT set_config('test.other_trip',:'other_trip',true);
DO $$ BEGIN
  BEGIN
    INSERT INTO public.trip_comments("tripId","itemId",content) VALUES(current_setting('test.other_trip'),'collab-item','Cross-trip');
    RAISE EXCEPTION 'Cross-trip comment accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.trip_comments) <> 2 THEN RAISE EXCEPTION 'Member cannot read both threads'; END IF;
  IF (SELECT count(DISTINCT type) FROM public.notifications) <> 6
    OR (SELECT count(*) FROM public.notifications WHERE type='ITINERARY_EDITED') <> 1 THEN
    RAISE EXCEPTION 'Missing notifications or duplicate no-op notifications';
  END IF;
END $$;
DO $$ DECLARE activity_comment text; BEGIN
  SELECT id INTO activity_comment FROM public.trip_comments WHERE "itemId" = 'collab-item';
  IF (SELECT count(*) FROM public.unread_trip_comments(current_setting('test.trip')) WHERE count = 1) <> 2 THEN
    RAISE EXCEPTION 'Unread counts must distinguish both threads';
  END IF;
  INSERT INTO public.trip_comments("tripId","itemId",content)
    VALUES(current_setting('test.trip'),'collab-item','See you there');
  IF NOT EXISTS(SELECT 1 FROM public.trip_comment_counts(current_setting('test.trip'))
    WHERE kind = 'activity' AND "targetId" = 'collab-item' AND total = 2 AND unread = 1) THEN
    RAISE EXCEPTION 'Total must include both authors and unread must exclude the reader';
  END IF;
  PERFORM public.mark_trip_comments_read(activity_comment);
  IF NOT EXISTS(SELECT 1 FROM public.trip_comment_counts(current_setting('test.trip'))
    WHERE kind = 'activity' AND "targetId" = 'collab-item' AND total = 2 AND unread = 0) THEN
    RAISE EXCEPTION 'Reading a thread changed its total';
  END IF;
  IF EXISTS(SELECT 1 FROM public.unread_trip_comments(current_setting('test.trip')) WHERE kind = 'activity')
    OR NOT EXISTS(SELECT 1 FROM public.unread_trip_comments(current_setting('test.trip')) WHERE kind = 'suggestion') THEN
    RAISE EXCEPTION 'Read position affected the wrong thread';
  END IF;
END $$;
SELECT public.cast_vote(:'suggestion',1);
DELETE FROM public.itinerary_items WHERE id='collab-item';
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.notifications WHERE type IN ('ITINERARY_EDITED','SUGGESTION_CHANGED')) <> 2 THEN
    RAISE EXCEPTION 'Vote or activity removal did not notify';
  END IF;
  IF (SELECT count(*) FROM public.trip_comments) <> 1 THEN RAISE EXCEPTION 'Activity deletion did not clean up its thread'; END IF;
END $$;
DELETE FROM public.suggestions WHERE id=:'suggestion';
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.trip_comments) THEN RAISE EXCEPTION 'Suggestion thread was not cleaned up'; END IF;
  IF (SELECT count(*) FROM public.notifications WHERE type='SUGGESTION_CHANGED') <> 2 THEN
    RAISE EXCEPTION 'Suggestion deletion did not notify';
  END IF;
END $$;
ROLLBACK;
