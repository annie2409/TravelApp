-- User-owned place lists (Want to go + custom). Membership is place_list_items.
BEGIN;

CREATE TABLE public.place_lists (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0 AND char_length(name) <= 80),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("userId", name)
);
CREATE INDEX place_lists_user_idx ON public.place_lists ("userId", "updatedAt" DESC);

CREATE TABLE public.place_list_items (
  "listId" text NOT NULL REFERENCES public.place_lists(id) ON DELETE CASCADE,
  "placeId" text NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  "addedAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("listId", "placeId")
);
CREATE INDEX place_list_items_place_idx ON public.place_list_items ("placeId");

ALTER TABLE public.place_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.place_list_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_lists, public.place_list_items FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, DELETE ON public.place_lists TO authenticated;
GRANT UPDATE (name, "updatedAt") ON public.place_lists TO authenticated;
CREATE POLICY place_lists_own ON public.place_lists FOR ALL TO authenticated
  USING ("userId" = public.app_user_id())
  WITH CHECK ("userId" = public.app_user_id());

GRANT SELECT, INSERT, DELETE ON public.place_list_items TO authenticated;
CREATE POLICY place_list_items_own ON public.place_list_items FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.place_lists l
      WHERE l.id = "listId" AND l."userId" = public.app_user_id()
    )
    AND EXISTS (
      SELECT 1 FROM public.places p
      WHERE p.id = "placeId" AND p."userId" = public.app_user_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.place_lists l
      WHERE l.id = "listId" AND l."userId" = public.app_user_id()
    )
    AND EXISTS (
      SELECT 1 FROM public.places p
      WHERE p.id = "placeId" AND p."userId" = public.app_user_id()
    )
  );

-- Ensure a default Want to go list; return its id.
CREATE OR REPLACE FUNCTION public.ensure_want_to_go_list()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid text := public.app_user_id();
  lid text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign-in required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.place_lists ("userId", name)
  VALUES (uid, 'Want to go')
  ON CONFLICT ("userId", name) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO lid;
  RETURN lid;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_want_to_go_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_want_to_go_list() TO authenticated;

COMMIT;
