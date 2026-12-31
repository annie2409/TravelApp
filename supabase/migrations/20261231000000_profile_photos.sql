BEGIN;

-- Keep the thumbnail out of user records repeated in chat, trips and presence.
CREATE TABLE public.profile_photos (
  user_id text PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  jpeg bytea NOT NULL CHECK (
    octet_length(jpeg) BETWEEN 5 AND 131072
    AND substring(jpeg FROM 1 FOR 3) = decode('ffd8ff', 'hex')
    AND substring(jpeg FROM octet_length(jpeg) - 1) = decode('ffd9', 'hex')
  )
);
ALTER TABLE public.profile_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT(id, jpeg) ON public.profile_photos TO authenticated;

-- Match profile visibility, including list_trip_join_requests while pending.
CREATE POLICY profile_photos_read ON public.profile_photos FOR SELECT TO authenticated
USING (
  public.shares_trip(user_id) OR EXISTS (
    SELECT 1 FROM public.trip_join_requests r
    WHERE r."userId" = profile_photos.user_id AND r.status = 'PENDING'
      AND public.is_trip_member(r."tripId")
  )
);

CREATE FUNCTION public.read_profile_photo(photo_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT replace(encode(jpeg, 'base64'), chr(10), '')
  FROM public.profile_photos WHERE id = photo_id
$$;

-- Older clients send the current avatar along with every name edit. Accept
-- unchanged values while requiring the owner-scoped RPC for real changes.
CREATE FUNCTION public.guard_profile_photo() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF current_user = 'authenticated' AND NEW.avatar IS DISTINCT FROM OLD.avatar THEN
    RAISE EXCEPTION 'Use the profile photo editor' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_profile_photo() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_profile_photo BEFORE UPDATE OF avatar ON public.users
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_photo();

-- Change the reference and bytes in one transaction. A fresh ID invalidates
-- old previews, even if two devices replace the same photo concurrently.
CREATE FUNCTION public.save_profile_photo(profile_name text, photo_base64 text)
RETURNS TABLE(id text, email text, name text, avatar text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account public.users;
  photo_id uuid;
BEGIN
  account := public.ensure_profile();
  IF photo_base64 IS NULL THEN
    DELETE FROM public.profile_photos WHERE user_id = account.id;
  ELSE
    IF octet_length(photo_base64) > 174764 THEN
      RAISE EXCEPTION 'Profile photo too large' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.profile_photos(user_id, jpeg)
    VALUES (account.id, decode(photo_base64, 'base64'))
    ON CONFLICT (user_id) DO UPDATE SET id = gen_random_uuid(), jpeg = EXCLUDED.jpeg
    RETURNING profile_photos.id INTO photo_id;
  END IF;

  RETURN QUERY UPDATE public.users u
    SET name = trim(profile_name), avatar = 'photo:' || photo_id::text
    WHERE u.id = account.id
    RETURNING u.id, u.email, u.name, u.avatar;
END;
$$;
REVOKE ALL ON FUNCTION public.read_profile_photo(uuid), public.save_profile_photo(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.read_profile_photo(uuid), public.save_profile_photo(text,text) TO authenticated;

COMMIT;
