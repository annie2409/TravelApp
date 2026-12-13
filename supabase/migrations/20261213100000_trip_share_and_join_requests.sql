-- Read-only trip share tokens, invite previews, and collaborator join requests.
BEGIN;

ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'JOIN_REQUESTED';
ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'JOIN_REQUEST_APPROVED';
ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'JOIN_REQUEST_DECLINED';

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS "shareToken" text NOT NULL DEFAULT gen_random_uuid()::text;

CREATE UNIQUE INDEX IF NOT EXISTS "trips_shareToken_key"
  ON public.trips ("shareToken");

CREATE TABLE IF NOT EXISTS public.trip_join_requests (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tripId" text NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  "userId" text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'DECLINED')),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  "reviewedById" text REFERENCES public.users(id) ON DELETE SET NULL,
  "reviewedAt" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("tripId", "userId")
);

CREATE INDEX IF NOT EXISTS trip_join_requests_trip_status_idx
  ON public.trip_join_requests ("tripId", status, "createdAt" ASC);
CREATE INDEX IF NOT EXISTS trip_join_requests_user_idx
  ON public.trip_join_requests ("userId", status);

ALTER TABLE public.trip_join_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_join_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trip_join_requests TO authenticated;

CREATE POLICY trip_join_requests_read ON public.trip_join_requests
  FOR SELECT TO authenticated
  USING ("userId" = public.app_user_id() OR public.is_trip_member("tripId"));

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.trip_join_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER broadcast_change AFTER INSERT OR UPDATE OR DELETE ON public.trip_join_requests
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_trip_change();

-- Safe read-only trip snapshot for anyone holding a trip's shareToken.
-- Never exposes inviteCode, shareToken, member emails, chat messages, or votes.
CREATE OR REPLACE FUNCTION public.get_shared_trip(share_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  t public.trips;
  uid text := public.app_user_id();
  is_member boolean := false;
  req_status text := NULL;
  owner_name text;
  member_count integer;
  items_json jsonb;
BEGIN
  IF share_token IS NULL OR length(trim(share_token)) = 0 THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  SELECT * INTO t
  FROM public.trips
  WHERE "shareToken" = trim(share_token);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  IF uid IS NOT NULL THEN
    is_member := public.is_trip_member(t.id);
    SELECT r.status INTO req_status
    FROM public.trip_join_requests r
    WHERE r."tripId" = t.id AND r."userId" = uid;
  END IF;

  SELECT u.name INTO owner_name
  FROM public.users u
  WHERE u.id = t."ownerId";

  SELECT count(*)::integer INTO member_count
  FROM public.trip_members m
  WHERE m."tripId" = t.id;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'tripId', i."tripId",
        'title', i.title,
        'location', i.location,
        'lat', i.lat,
        'lng', i.lng,
        'placeId', i."placeId",
        'date', i.date,
        'startTime', i."startTime",
        'endTime', i."endTime",
        'notes', i.notes,
        'order', i."order",
        'dayIndex', i."dayIndex",
        'category', i.category,
        'status', i.status,
        'transportMode', i."transportMode"
      )
      ORDER BY i."dayIndex" ASC, i."order" ASC, i."createdAt" ASC
    ),
    '[]'::jsonb
  ) INTO items_json
  FROM public.itinerary_items i
  WHERE i."tripId" = t.id;

  RETURN jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'description', t.description,
    'destination', t.destination,
    'startDate', t."startDate",
    'endDate', t."endDate",
    'coverImage', t."coverImage",
    'ownerName', coalesce(owner_name, 'Trip organizer'),
    'memberCount', greatest(coalesce(member_count, 1), 1),
    'isMember', is_member,
    'requestStatus', req_status,
    'itineraryItems', items_json
  );
END;
$$;

-- Safe collaborator invitation card metadata before joining.
-- Never exposes inviteCode, shareToken, itinerary details, or member emails.
CREATE OR REPLACE FUNCTION public.preview_trip_invite(invite_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  t public.trips;
  uid text := public.app_user_id();
  is_member boolean := false;
  owner_name text;
  member_count integer;
BEGIN
  IF invite_code IS NULL OR length(trim(invite_code)) = 0 THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  SELECT * INTO t
  FROM public.trips
  WHERE "inviteCode" = trim(invite_code);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  IF uid IS NOT NULL THEN
    is_member := public.is_trip_member(t.id);
  END IF;

  SELECT u.name INTO owner_name
  FROM public.users u
  WHERE u.id = t."ownerId";

  SELECT count(*)::integer INTO member_count
  FROM public.trip_members m
  WHERE m."tripId" = t.id;

  RETURN jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'description', t.description,
    'destination', t.destination,
    'startDate', t."startDate",
    'endDate', t."endDate",
    'coverImage', t."coverImage",
    'ownerName', coalesce(owner_name, 'Trip organizer'),
    'memberCount', greatest(coalesce(member_count, 1), 1),
    'isMember', is_member
  );
END;
$$;

-- Authenticated visitor requests edit access from a read-only share link.
CREATE OR REPLACE FUNCTION public.request_to_join_trip(
  share_token text,
  request_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid text := public.app_user_id();
  requester public.users;
  t public.trips;
  existing public.trip_join_requests;
  req_id text;
  clean_note text := nullif(left(trim(coalesce(request_note, '')), 500), '');
BEGIN
  IF uid IS NULL THEN
    requester := public.ensure_profile();
    uid := requester.id;
  ELSE
    SELECT * INTO requester FROM public.users WHERE id = uid;
  END IF;

  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign-in required' USING ERRCODE = '42501';
  END IF;

  IF share_token IS NULL OR length(trim(share_token)) = 0 THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  SELECT * INTO t
  FROM public.trips
  WHERE "shareToken" = trim(share_token);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired share link';
  END IF;

  IF public.is_trip_member(t.id) THEN
    RETURN jsonb_build_object(
      'tripId', t.id,
      'status', 'ALREADY_MEMBER'
    );
  END IF;

  SELECT * INTO existing
  FROM public.trip_join_requests
  WHERE "tripId" = t.id AND "userId" = uid
  FOR UPDATE;

  IF FOUND AND existing.status = 'PENDING' THEN
    IF clean_note IS NOT NULL AND clean_note IS DISTINCT FROM existing.note THEN
      UPDATE public.trip_join_requests
      SET note = clean_note
      WHERE id = existing.id;
    END IF;
    RETURN jsonb_build_object(
      'tripId', t.id,
      'requestId', existing.id,
      'status', 'PENDING'
    );
  END IF;

  INSERT INTO public.trip_join_requests ("tripId", "userId", status, note, "reviewedById", "reviewedAt")
  VALUES (t.id, uid, 'PENDING', clean_note, NULL, NULL)
  ON CONFLICT ("tripId", "userId") DO UPDATE
    SET status = 'PENDING',
        note = coalesce(EXCLUDED.note, public.trip_join_requests.note),
        "reviewedById" = NULL,
        "reviewedAt" = NULL,
        "createdAt" = now()
  RETURNING id INTO req_id;

  INSERT INTO public.notifications ("userId", "tripId", type, message)
  SELECT
    m."userId",
    t.id,
    'JOIN_REQUESTED'::public."NotificationType",
    coalesce(requester.name, 'A traveler') || ' requested edit access to “' || t.name || '”'
  FROM public.trip_members m
  WHERE m."tripId" = t.id AND m."userId" <> uid;

  RETURN jsonb_build_object(
    'tripId', t.id,
    'requestId', req_id,
    'status', 'PENDING'
  );
END;
$$;

-- Trip members view pending join requests with requester profile info.
CREATE OR REPLACE FUNCTION public.list_trip_join_requests(trip_id text)
RETURNS TABLE (
  id text,
  "tripId" text,
  "userId" text,
  status text,
  note text,
  "createdAt" timestamptz,
  "userName" text,
  "userEmail" text,
  "userAvatar" text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.app_user_id() IS NULL OR NOT public.is_trip_member(trip_id) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r."tripId",
    r."userId",
    r.status,
    r.note,
    r."createdAt",
    u.name,
    u.email,
    u.avatar
  FROM public.trip_join_requests r
  JOIN public.users u ON u.id = r."userId"
  WHERE r."tripId" = trip_id AND r.status = 'PENDING'
  ORDER BY r."createdAt" ASC, r.id ASC;
END;
$$;

-- Trip members approve or decline a pending join request.
CREATE OR REPLACE FUNCTION public.respond_trip_join_request(
  request_id text,
  decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid text := public.app_user_id();
  req public.trip_join_requests;
  trip_name text;
  normalized text := upper(trim(coalesce(decision, '')));
BEGIN
  IF normalized NOT IN ('APPROVE', 'DECLINE') THEN
    RAISE EXCEPTION 'Invalid join request decision';
  END IF;

  SELECT * INTO req
  FROM public.trip_join_requests
  WHERE id = request_id
  FOR UPDATE;

  IF NOT FOUND OR uid IS NULL OR NOT public.is_trip_member(req."tripId") THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT name INTO trip_name
  FROM public.trips
  WHERE id = req."tripId";

  IF normalized = 'APPROVE' THEN
    UPDATE public.trip_join_requests
    SET status = 'APPROVED',
        "reviewedById" = uid,
        "reviewedAt" = now()
    WHERE id = req.id;

    INSERT INTO public.trip_members ("userId", "tripId", role)
    VALUES (req."userId", req."tripId", 'EDITOR')
    ON CONFLICT ("userId", "tripId") DO UPDATE
      SET role = CASE
        WHEN public.trip_members.role = 'OWNER' THEN 'OWNER'::public."MemberRole"
        ELSE 'EDITOR'::public."MemberRole"
      END;

    INSERT INTO public.notifications ("userId", "tripId", type, message)
    VALUES (
      req."userId",
      req."tripId",
      'JOIN_REQUEST_APPROVED'::public."NotificationType",
      'Your request to join “' || coalesce(trip_name, 'the trip') || '” was approved — you can now edit the itinerary'
    );

    RETURN jsonb_build_object(
      'tripId', req."tripId",
      'requestId', req.id,
      'status', 'APPROVED'
    );
  ELSE
    UPDATE public.trip_join_requests
    SET status = 'DECLINED',
        "reviewedById" = uid,
        "reviewedAt" = now()
    WHERE id = req.id;

    INSERT INTO public.notifications ("userId", "tripId", type, message)
    VALUES (
      req."userId",
      NULL,
      'JOIN_REQUEST_DECLINED'::public."NotificationType",
      'Your request to join “' || coalesce(trip_name, 'the trip') || '” was declined'
    );

    RETURN jsonb_build_object(
      'tripId', req."tripId",
      'requestId', req.id,
      'status', 'DECLINED'
    );
  END IF;
END;
$$;

-- Direct collaborator invite link grants edit access and resolves any pending join request.
CREATE OR REPLACE FUNCTION public.join_trip(invite_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid text := public.app_user_id();
  tid text;
BEGIN
  IF uid IS NULL THEN
    uid := (SELECT id FROM public.ensure_profile());
  END IF;
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign-in required' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO tid
  FROM public.trips
  WHERE "inviteCode" = trim(coalesce(invite_code, ''));

  IF tid IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  INSERT INTO public.trip_members ("userId", "tripId", role)
  VALUES (uid, tid, 'EDITOR')
  ON CONFLICT ("userId", "tripId") DO NOTHING;

  UPDATE public.trip_join_requests
  SET status = 'APPROVED',
      "reviewedById" = uid,
      "reviewedAt" = now()
  WHERE "tripId" = tid AND "userId" = uid AND status = 'PENDING';

  RETURN tid;
END;
$$;

REVOKE ALL ON FUNCTION public.get_shared_trip(text), public.preview_trip_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trip(text), public.preview_trip_invite(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION
  public.request_to_join_trip(text, text),
  public.list_trip_join_requests(text),
  public.respond_trip_join_request(text, text),
  public.join_trip(text)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.request_to_join_trip(text, text),
  public.list_trip_join_requests(text),
  public.respond_trip_join_request(text, text),
  public.join_trip(text)
TO authenticated;

COMMIT;
