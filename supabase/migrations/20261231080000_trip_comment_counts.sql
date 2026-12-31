BEGIN;

-- Count the whole thread, even when the reader has caught up or wrote every comment.
CREATE FUNCTION public.trip_comment_counts(trip_id text)
RETURNS TABLE(kind text, "targetId" text, total integer, unread integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN c."itemId" IS NOT NULL THEN 'activity' ELSE 'suggestion' END,
    coalesce(c."itemId", c."suggestionId"),
    count(*)::integer,
    count(*) FILTER (
      WHERE c."userId" <> public.app_user_id()
        AND (r."commentId" IS NULL OR (c."createdAt", c.id) > (r."seenAt", r."commentId"))
    )::integer
  FROM public.trip_comments c
  LEFT JOIN public.trip_comment_reads r
    ON r."userId" = public.app_user_id() AND r."tripId" = c."tripId"
    AND r.kind = CASE WHEN c."itemId" IS NOT NULL THEN 'activity' ELSE 'suggestion' END
    AND r."targetId" = coalesce(c."itemId", c."suggestionId")
  WHERE c."tripId" = trip_id AND public.is_trip_member(trip_id)
  GROUP BY 1, 2
$$;

REVOKE ALL ON FUNCTION public.trip_comment_counts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_comment_counts(text) TO authenticated;

-- Older clients expect only threads with unread comments.
CREATE OR REPLACE FUNCTION public.unread_trip_comments(trip_id text)
RETURNS TABLE(kind text, "targetId" text, count integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT kind, "targetId", unread FROM public.trip_comment_counts(trip_id) WHERE unread > 0
$$;

COMMIT;
