-- Run on a disposable migrated PostgreSQL database. All test data rolls back.
BEGIN;

INSERT INTO auth.users(id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('20000000-0000-0000-0000-000000000001', 'share-owner@example.test', now(), '{"full_name":"Alice Organizer"}'),
  ('20000000-0000-0000-0000-000000000002', 'share-requester@example.test', now(), '{"full_name":"Benny Traveler"}'),
  ('20000000-0000-0000-0000-000000000003', 'share-outsider@example.test', now(), '{"full_name":"Curious Visitor"}'),
  ('20000000-0000-0000-0000-000000000004', 'invite-direct@example.test', now(), '{"full_name":"Direct Collaborator"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
SELECT id AS owner_id FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Kyoto Autumn Escape","destination":"Kyoto, Japan","startDate":"2026-11-10","endDate":"2026-11-15"}') AS trip_id \gset
SELECT "inviteCode" AS invite_code, "shareToken" AS share_token FROM public.trips WHERE id = :'trip_id' \gset

INSERT INTO public.itinerary_items(id, "tripId", "createdById", title, location, lat, lng, "dayIndex", "order", "startTime", "endTime")
VALUES ('kyoto-stop-1', :'trip_id', :'owner_id', 'Fushimi Inari Shrine', 'Fushimi Ward, Kyoto', 34.9671, 135.7727, 0, 0, '08:00', '10:30');

INSERT INTO public.messages("tripId", "userId", content)
VALUES (:'trip_id', :'owner_id', 'Private budget chat note');

SELECT set_config('test.trip_id', :'trip_id', true);
SELECT set_config('test.invite_code', :'invite_code', true);
SELECT set_config('test.share_token', :'share_token', true);

DO $$
BEGIN
  IF current_setting('test.invite_code') = current_setting('test.share_token') THEN
    RAISE EXCEPTION 'shareToken must never equal inviteCode';
  END IF;
END $$;

-- 1. Anonymous visitor can preview shared trip & invite card without leaking secrets or private chat.
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);

DO $$
DECLARE
  shared jsonb;
  invite_preview jsonb;
BEGIN
  shared := public.get_shared_trip(current_setting('test.share_token'));
  IF shared->>'name' <> 'Kyoto Autumn Escape'
     OR (shared->>'isMember')::boolean IS DISTINCT FROM false
     OR jsonb_array_length(shared->'itineraryItems') <> 1
     OR shared ? 'inviteCode'
     OR shared ? 'shareToken'
     OR shared::text LIKE '%Private budget chat note%'
     OR shared::text LIKE '%share-owner@example.test%' THEN
    RAISE EXCEPTION 'Anonymous shared preview leaked private fields or missed itinerary: %', shared;
  END IF;

  invite_preview := public.preview_trip_invite(current_setting('test.invite_code'));
  IF invite_preview->>'name' <> 'Kyoto Autumn Escape'
     OR invite_preview ? 'inviteCode'
     OR invite_preview ? 'shareToken'
     OR invite_preview ? 'itineraryItems' THEN
    RAISE EXCEPTION 'Invite preview returned unexpected fields: %', invite_preview;
  END IF;

  BEGIN
    PERFORM public.request_to_join_trip(current_setting('test.share_token'), 'Let me in');
    RAISE EXCEPTION 'Anonymous user allowed to request join';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 2. Authenticated non-member cannot use shareToken as inviteCode, can request to join, and cannot self-approve.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);

DO $$
DECLARE
  req1 jsonb;
  req2 jsonb;
  shared_after jsonb;
BEGIN
  BEGIN
    PERFORM public.join_trip(current_setting('test.share_token'));
    RAISE EXCEPTION 'shareToken was accepted as direct inviteCode';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid invite code' THEN RAISE; END IF;
  END;

  -- request_to_join_trip auto-ensures profile even before my_profile() is called
  req1 := public.request_to_join_trip(current_setting('test.share_token'), 'Would love to add food spots!');
  IF req1->>'status' <> 'PENDING' THEN
    RAISE EXCEPTION 'Expected PENDING join request, got %', req1;
  END IF;
  PERFORM set_config('test.request_id', req1->>'requestId', true);

  -- Idempotent repeat does not fail or duplicate notifications
  req2 := public.request_to_join_trip(current_setting('test.share_token'), 'Updated note');
  IF req2->>'requestId' <> req1->>'requestId' THEN
    RAISE EXCEPTION 'Duplicate join request created new row';
  END IF;

  shared_after := public.get_shared_trip(current_setting('test.share_token'));
  IF shared_after->>'requestStatus' <> 'PENDING' THEN
    RAISE EXCEPTION 'Shared preview did not reflect caller PENDING requestStatus: %', shared_after;
  END IF;

  -- Requester cannot list all trip join requests or self-approve
  BEGIN
    PERFORM * FROM public.list_trip_join_requests(current_setting('test.trip_id'));
    RAISE EXCEPTION 'Non-member listed trip join requests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.respond_trip_join_request(current_setting('test.request_id'), 'APPROVE');
    RAISE EXCEPTION 'Requester self-approved join request';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 3. Unrelated third-party authenticated user cannot see the join request row via RLS.
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000003', true);
SELECT * FROM public.my_profile();
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.trip_join_requests) THEN
    RAISE EXCEPTION 'Unrelated user saw another user join request';
  END IF;
END $$;

-- 4. Trip owner sees exactly 1 JOIN_REQUESTED notification, lists pending request, declines, then approves re-request.
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
DO $$
DECLARE
  pending_count integer;
  requester_email text;
  decline_res jsonb;
BEGIN
  IF (SELECT count(*) FROM public.notifications WHERE type = 'JOIN_REQUESTED') <> 1 THEN
    RAISE EXCEPTION 'Expected exactly 1 JOIN_REQUESTED notification for owner';
  END IF;

  SELECT count(*), max("userEmail")
  INTO pending_count, requester_email
  FROM public.list_trip_join_requests(current_setting('test.trip_id'));

  IF pending_count <> 1 OR requester_email <> 'share-requester@example.test' THEN
    RAISE EXCEPTION 'Unexpected pending join requests: count=%, email=%', pending_count, requester_email;
  END IF;

  decline_res := public.respond_trip_join_request(current_setting('test.request_id'), 'DECLINE');
  IF decline_res->>'status' <> 'DECLINED' THEN
    RAISE EXCEPTION 'Decline failed: %', decline_res;
  END IF;
END $$;

-- Declined user still has no trip edit access, can re-request, and gets approved for full edit access.
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);
DO $$
DECLARE
  rereq jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.trips WHERE id = current_setting('test.trip_id')) THEN
    RAISE EXCEPTION 'Declined user gained read access to private trip row';
  END IF;
  IF (SELECT count(*) FROM public.notifications WHERE type = 'JOIN_REQUEST_DECLINED') <> 1 THEN
    RAISE EXCEPTION 'Declined user did not receive notification';
  END IF;

  rereq := public.request_to_join_trip(current_setting('test.share_token'), 'Re-requesting access');
  IF rereq->>'status' <> 'PENDING' THEN
    RAISE EXCEPTION 'Re-request after decline did not reset to PENDING';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
DO $$
DECLARE
  approve_res jsonb;
BEGIN
  approve_res := public.respond_trip_join_request(current_setting('test.request_id'), 'APPROVE');
  IF approve_res->>'status' <> 'APPROVED' THEN
    RAISE EXCEPTION 'Approve failed: %', approve_res;
  END IF;
  IF EXISTS (SELECT 1 FROM public.list_trip_join_requests(current_setting('test.trip_id'))) THEN
    RAISE EXCEPTION 'Approved request still returned in pending list';
  END IF;
END $$;

-- Approved requester is now an EDITOR member and can edit itinerary items!
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.notifications WHERE type = 'JOIN_REQUEST_APPROVED') <> 1 THEN
    RAISE EXCEPTION 'Approved user did not receive approval notification';
  END IF;

  UPDATE public.itinerary_items
  SET title = 'Fushimi Inari Sunrise Hike'
  WHERE id = 'kyoto-stop-1';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approved collaborator could not edit itinerary item';
  END IF;
END $$;

-- 5. Direct invite link joins with EDITOR access and clears any pending request.
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000004', true);
DO $$
DECLARE
  joined_trip text;
BEGIN
  PERFORM public.request_to_join_trip(current_setting('test.share_token'), 'Pending first');
  joined_trip := public.join_trip(current_setting('test.invite_code'));
  IF joined_trip <> current_setting('test.trip_id') THEN
    RAISE EXCEPTION 'join_trip returned wrong tripId';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.trip_join_requests
    WHERE "tripId" = joined_trip AND "userId" = public.app_user_id() AND status = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'join_trip did not resolve pending join request';
  END IF;
END $$;

ROLLBACK;
