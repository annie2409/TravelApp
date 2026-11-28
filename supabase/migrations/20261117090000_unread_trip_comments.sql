BEGIN;

CREATE INDEX trip_comments_trip_idx ON public.trip_comments ("tripId");

-- One read position per member and thread, anchored to an actual comment.
CREATE TABLE public.trip_comment_reads (
  "userId" text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "commentId" text NOT NULL REFERENCES public.trip_comments(id) ON DELETE CASCADE,
  "tripId" text NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  "targetId" text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('activity', 'suggestion')),
  "seenAt" timestamptz NOT NULL,
  PRIMARY KEY ("userId", "tripId", kind, "targetId")
);
ALTER TABLE public.trip_comment_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_comment_reads FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.unread_trip_comments(trip_id text)
RETURNS TABLE(kind text, "targetId" text, count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN c."itemId" IS NOT NULL THEN 'activity' ELSE 'suggestion' END,
    coalesce(c."itemId", c."suggestionId"), count(*)::integer
  FROM public.trip_comments c
  LEFT JOIN public.trip_comment_reads r
    ON r."userId" = public.app_user_id() AND r."tripId" = c."tripId"
    AND r.kind = CASE WHEN c."itemId" IS NOT NULL THEN 'activity' ELSE 'suggestion' END
    AND r."targetId" = coalesce(c."itemId", c."suggestionId")
  WHERE c."tripId" = trip_id AND public.is_trip_member(trip_id)
    AND c."userId" <> public.app_user_id()
    AND (r."commentId" IS NULL OR (c."createdAt", c.id) > (r."seenAt", r."commentId"))
  GROUP BY 1, 2
$$;

CREATE FUNCTION public.mark_trip_comments_read(comment_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  c public.trip_comments;
  uid text := public.app_user_id();
BEGIN
  SELECT * INTO c FROM public.trip_comments WHERE id = comment_id;
  IF NOT FOUND OR uid IS NULL OR NOT public.is_trip_member(c."tripId") THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.trip_comment_reads AS r ("userId", "commentId", "tripId", "targetId", kind, "seenAt")
  VALUES (uid, c.id, c."tripId", coalesce(c."itemId", c."suggestionId"),
    CASE WHEN c."itemId" IS NOT NULL THEN 'activity' ELSE 'suggestion' END, c."createdAt")
  ON CONFLICT ("userId", "tripId", kind, "targetId") DO UPDATE
    SET "commentId" = excluded."commentId", "seenAt" = excluded."seenAt"
    WHERE (excluded."seenAt", excluded."commentId") > (r."seenAt", r."commentId");
END $$;

REVOKE ALL ON FUNCTION public.unread_trip_comments(text), public.mark_trip_comments_read(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unread_trip_comments(text), public.mark_trip_comments_read(text) TO authenticated;

COMMIT;
