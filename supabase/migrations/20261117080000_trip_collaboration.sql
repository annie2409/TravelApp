BEGIN;

ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'TRIP_EDITED';
ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'SUGGESTION_CHANGED';
ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'ACTIVITY_COMMENT';
ALTER TYPE public."NotificationType" ADD VALUE IF NOT EXISTS 'SUGGESTION_COMMENT';

ALTER TABLE public.itinerary_items ADD UNIQUE (id, "tripId");
ALTER TABLE public.suggestions ADD UNIQUE (id, "tripId");

CREATE TABLE public.trip_comments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tripId" text NOT NULL,
  "itemId" text,
  "suggestionId" text,
  "userId" text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE DEFAULT public.app_user_id(),
  content text NOT NULL CHECK (char_length(content) <= 2000 AND content ~ '[^[:space:]]'),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls("itemId", "suggestionId") = 1),
  FOREIGN KEY ("itemId", "tripId") REFERENCES public.itinerary_items(id, "tripId") ON DELETE CASCADE,
  FOREIGN KEY ("suggestionId", "tripId") REFERENCES public.suggestions(id, "tripId") ON DELETE CASCADE
);
CREATE INDEX trip_comments_item_idx ON public.trip_comments ("itemId", "tripId", "createdAt", id);
CREATE INDEX trip_comments_suggestion_idx ON public.trip_comments ("suggestionId", "tripId", "createdAt", id);

ALTER TABLE public.trip_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_comments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trip_comments TO authenticated;
GRANT INSERT ("tripId", "itemId", "suggestionId", content) ON public.trip_comments TO authenticated;
CREATE POLICY trip_comments_read ON public.trip_comments FOR SELECT TO authenticated
  USING (public.is_trip_member("tripId"));
CREATE POLICY trip_comments_insert ON public.trip_comments FOR INSERT TO authenticated
  WITH CHECK (public.is_trip_member("tripId") AND "userId" = public.app_user_id());

CREATE OR REPLACE FUNCTION public.notify_trip() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor text := public.app_user_id();
  tid text;
  kind public."NotificationType";
  body text;
  activity_title text;
  row_data jsonb := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
BEGIN
  IF TG_OP = 'UPDATE' AND row_data - 'updatedAt' = to_jsonb(OLD) - 'updatedAt' THEN
    RETURN NULL;
  END IF;

  tid := row_data->>'tripId';
  CASE TG_TABLE_NAME
    WHEN 'messages' THEN
      actor := coalesce(actor, NEW."userId");
      kind := 'NEW_MESSAGE';
      body := left(NEW.content, 60);
    WHEN 'trip_members' THEN
      IF NEW.role = 'OWNER' THEN RETURN NULL; END IF;
      actor := coalesce(actor, NEW."userId");
      kind := 'MEMBER_JOINED';
      body := 'Joined the trip';
    WHEN 'trips' THEN
      tid := NEW.id;
      kind := 'TRIP_EDITED';
      body := 'Updated trip “' || NEW.name || '”';
    WHEN 'itinerary_items' THEN
      IF TG_OP = 'INSERT' THEN
        kind := 'ACTIVITY_ADDED';
        body := 'Added activity “' || NEW.title || '”';
      ELSIF TG_OP = 'DELETE' THEN
        kind := 'ITINERARY_EDITED';
        body := 'Removed activity “' || OLD.title || '”';
      ELSE
        kind := 'ITINERARY_EDITED';
        body := 'Updated activity “' || NEW.title || '”';
      END IF;
    WHEN 'suggestions' THEN
      kind := 'SUGGESTION_CHANGED';
      body := CASE TG_OP WHEN 'INSERT' THEN 'Suggested ' WHEN 'DELETE' THEN 'Removed suggestion '
        ELSE 'Changed a vote on ' END || '“' || (row_data->>'title') || '”';
    WHEN 'trip_comments' THEN
      IF NEW."itemId" IS NOT NULL THEN
        kind := 'ACTIVITY_COMMENT';
        SELECT title INTO activity_title FROM public.itinerary_items WHERE id = NEW."itemId";
      ELSE
        kind := 'SUGGESTION_COMMENT';
        SELECT title INTO activity_title FROM public.suggestions WHERE id = NEW."suggestionId";
      END IF;
      body := 'Commented on “' || activity_title || '”: ' || left(trim(NEW.content), 80);
    ELSE
      RETURN NULL;
  END CASE;

  -- Skip cascaded trip deletion and writes without an identifiable member.
  IF actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.trips WHERE id = tid)
     OR NOT EXISTS (SELECT 1 FROM public.trip_members WHERE "tripId" = tid AND "userId" = actor) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.notifications ("userId", "tripId", type, message)
    SELECT m."userId", tid, kind,
      coalesce((SELECT name FROM public.users WHERE id = actor), 'A member') || ': ' || body
    FROM public.trip_members m WHERE m."tripId" = tid AND m."userId" <> actor;
  RETURN NULL;
END $$;

DROP TRIGGER notify_item ON public.itinerary_items;
CREATE TRIGGER notify_item AFTER INSERT OR UPDATE OR DELETE ON public.itinerary_items
  FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER notify_suggestion AFTER INSERT OR UPDATE OR DELETE ON public.suggestions
  FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER notify_trip_update AFTER UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER notify_comment AFTER INSERT ON public.trip_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER broadcast_change AFTER INSERT ON public.trip_comments
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_trip_change();

COMMIT;
