-- App IDs remain TEXT so imported trips and memberships keep their references.
BEGIN;
ALTER TABLE public.users ADD COLUMN "authId" uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX users_email_lower_key ON public.users(lower(email));

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','trips','trip_members','itinerary_items','messages','suggestions','votes','notifications','places','place_notes','tags'] LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN id SET DEFAULT gen_random_uuid()::text', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['users','trips','itinerary_items','suggestions','places','place_notes'] LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN "updatedAt" SET DEFAULT now()', t);
  END LOOP;
END $$;
ALTER TABLE public.trips ALTER COLUMN "inviteCode" SET DEFAULT gen_random_uuid()::text;
ALTER TABLE public.trips ADD CONSTRAINT trip_name_valid CHECK (length(trim(name)) > 0);
ALTER TABLE public.itinerary_items ADD CONSTRAINT item_title_valid CHECK (length(trim(title)) > 0);
ALTER TABLE public.messages ADD CONSTRAINT message_content_valid CHECK (length(trim(content)) BETWEEN 1 AND 10000);
ALTER TABLE public.suggestions ADD CONSTRAINT suggestion_title_valid CHECK (length(trim(title)) > 0);
ALTER TABLE public.votes ADD CONSTRAINT vote_value_valid CHECK (value IN (-1,1));
ALTER TABLE public.places ADD CONSTRAINT place_name_valid CHECK (length(trim(name)) > 0);
ALTER TABLE public.place_notes ADD CONSTRAINT note_body_valid CHECK (length(trim(body)) > 0);

CREATE FUNCTION public.app_user_id() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM public.users WHERE "authId" = auth.uid()
$$;
CREATE FUNCTION public.is_trip_member(trip_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS(SELECT 1 FROM public.trips WHERE id=trip_id AND "ownerId"=public.app_user_id())
    OR EXISTS(SELECT 1 FROM public.trip_members WHERE "tripId"=trip_id AND "userId"=public.app_user_id())
$$;
CREATE FUNCTION public.shares_trip(other_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT other_id=public.app_user_id() OR EXISTS(
    SELECT 1 FROM public.trip_members m WHERE m."userId"=other_id AND public.is_trip_member(m."tripId"))
$$;

-- Only verified Auth identities may claim an existing profile with the same email.
CREATE FUNCTION public.ensure_profile() RETURNS public.users LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a auth.users; u public.users;
BEGIN
  SELECT * INTO a FROM auth.users WHERE id=auth.uid();
  IF a.id IS NULL OR a.email_confirmed_at IS NULL THEN RAISE EXCEPTION 'Verified sign-in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO u FROM public.users WHERE "authId"=a.id;
  IF FOUND THEN
    UPDATE public.users SET email=lower(a.email),"emailVerified"=true WHERE id=u.id RETURNING * INTO u;
    RETURN u;
  END IF;
  SELECT * INTO u FROM public.users WHERE lower(email)=lower(a.email) FOR UPDATE;
  IF FOUND THEN
    IF u."authId" IS NOT NULL AND u."authId"<>a.id THEN RAISE EXCEPTION 'Account already linked'; END IF;
    UPDATE public.users SET "authId"=a.id,"emailVerified"=true,"updatedAt"=now() WHERE id=u.id RETURNING * INTO u;
  ELSE
    INSERT INTO public.users(email,name,avatar,"authId","emailVerified") VALUES
      (lower(a.email),coalesce(nullif(a.raw_user_meta_data->>'full_name',''),split_part(a.email,'@',1)),a.raw_user_meta_data->>'avatar_url',a.id,true)
      RETURNING * INTO u;
  END IF;
  RETURN u;
END $$;
-- Public RPC returns only safe profile fields, never the legacy password hash.
CREATE FUNCTION public.my_profile() RETURNS TABLE(id text,email text,name text,avatar text) LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id,p.email,p.name,p.avatar FROM public.ensure_profile() p
$$;

CREATE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW."updatedAt"=now(); RETURN NEW; END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','trips','itinerary_items','suggestions','places','place_notes'] LOOP
    EXECUTE format('CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',t);
  END LOOP;
END $$;

-- Remove broad default grants before exposing any app table through PostgREST.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','trips','trip_members','itinerary_items','messages','suggestions','votes','notifications','places','place_notes','tags','place_tags'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated',t);
  END LOOP;
END $$;
GRANT SELECT(id,email,name,avatar) ON public.users TO authenticated;
GRANT UPDATE(name,avatar) ON public.users TO authenticated;
CREATE POLICY profiles_read ON public.users FOR SELECT TO authenticated USING(public.shares_trip(id));
CREATE POLICY profiles_update ON public.users FOR UPDATE TO authenticated USING(id=public.app_user_id()) WITH CHECK(id=public.app_user_id());
ALTER TABLE public.users ADD CONSTRAINT profile_name_valid CHECK(length(trim(name))>=1);

GRANT SELECT,DELETE ON public.trips TO authenticated;
GRANT UPDATE(name,description,destination,"startDate","endDate","coverImage") ON public.trips TO authenticated;
CREATE POLICY trips_read ON public.trips FOR SELECT TO authenticated USING(public.is_trip_member(id));
CREATE POLICY trips_update ON public.trips FOR UPDATE TO authenticated USING(public.is_trip_member(id)) WITH CHECK(public.is_trip_member(id));
CREATE POLICY trips_delete ON public.trips FOR DELETE TO authenticated USING("ownerId"=public.app_user_id());
GRANT SELECT ON public.trip_members TO authenticated;
CREATE POLICY members_read ON public.trip_members FOR SELECT TO authenticated USING(public.is_trip_member("tripId"));

GRANT SELECT,INSERT,DELETE ON public.itinerary_items TO authenticated;
GRANT UPDATE(title,location,lat,lng,"placeId",date,"startTime","endTime",notes,"order","dayIndex",category,budget,status,"transportMode") ON public.itinerary_items TO authenticated;
CREATE POLICY items_read ON public.itinerary_items FOR SELECT TO authenticated USING(public.is_trip_member("tripId"));
CREATE POLICY items_insert ON public.itinerary_items FOR INSERT TO authenticated WITH CHECK(public.is_trip_member("tripId") AND "createdById"=public.app_user_id());
CREATE POLICY items_update ON public.itinerary_items FOR UPDATE TO authenticated USING(public.is_trip_member("tripId")) WITH CHECK(public.is_trip_member("tripId"));
CREATE POLICY items_delete ON public.itinerary_items FOR DELETE TO authenticated USING(public.is_trip_member("tripId"));
GRANT SELECT,INSERT ON public.messages TO authenticated;
CREATE POLICY messages_read ON public.messages FOR SELECT TO authenticated USING(public.is_trip_member("tripId"));
CREATE POLICY messages_insert ON public.messages FOR INSERT TO authenticated WITH CHECK(public.is_trip_member("tripId") AND "userId"=public.app_user_id());
GRANT SELECT,DELETE ON public.suggestions TO authenticated;
GRANT INSERT("tripId","userId",title,location,lat,lng,"placeId",description) ON public.suggestions TO authenticated;
CREATE POLICY suggestions_read ON public.suggestions FOR SELECT TO authenticated USING(public.is_trip_member("tripId"));
CREATE POLICY suggestions_insert ON public.suggestions FOR INSERT TO authenticated WITH CHECK(public.is_trip_member("tripId") AND "userId"=public.app_user_id());
CREATE POLICY suggestions_delete ON public.suggestions FOR DELETE TO authenticated USING(public.is_trip_member("tripId") AND "userId"=public.app_user_id());
GRANT SELECT ON public.votes TO authenticated;
CREATE POLICY votes_read ON public.votes FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.suggestions s WHERE s.id="suggestionId" AND public.is_trip_member(s."tripId")));
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE(read) ON public.notifications TO authenticated;
CREATE POLICY notifications_read ON public.notifications FOR SELECT TO authenticated USING("userId"=public.app_user_id());
CREATE POLICY notifications_update ON public.notifications FOR UPDATE TO authenticated USING("userId"=public.app_user_id()) WITH CHECK("userId"=public.app_user_id());

GRANT SELECT,DELETE ON public.places TO authenticated;
CREATE POLICY places_own ON public.places FOR ALL TO authenticated USING("userId"=public.app_user_id()) WITH CHECK("userId"=public.app_user_id());
GRANT SELECT,INSERT,DELETE ON public.place_notes TO authenticated;
GRANT UPDATE(body,"sourceUrl") ON public.place_notes TO authenticated;
CREATE POLICY notes_own ON public.place_notes FOR ALL TO authenticated USING("userId"=public.app_user_id() AND EXISTS(SELECT 1 FROM public.places p WHERE p.id="placeId" AND p."userId"=public.app_user_id())) WITH CHECK("userId"=public.app_user_id() AND EXISTS(SELECT 1 FROM public.places p WHERE p.id="placeId" AND p."userId"=public.app_user_id()));
GRANT SELECT ON public.tags,public.place_tags TO authenticated;
CREATE POLICY tags_own ON public.tags FOR SELECT TO authenticated USING("userId"=public.app_user_id());
CREATE POLICY place_tags_own ON public.place_tags FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.places p WHERE p.id="placeId" AND p."userId"=public.app_user_id()));

CREATE FUNCTION public.create_trip(payload jsonb) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid text:=public.app_user_id(); tid text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required' USING ERRCODE='42501'; END IF;
  INSERT INTO public.trips(name,description,destination,"startDate","endDate","coverImage","ownerId") VALUES
    (payload->>'name',payload->>'description',payload->>'destination',nullif(payload->>'startDate','')::timestamp,nullif(payload->>'endDate','')::timestamp,payload->>'coverImage',uid) RETURNING id INTO tid;
  INSERT INTO public.trip_members("userId","tripId",role) VALUES(uid,tid,'OWNER');
  RETURN tid;
END $$;
CREATE FUNCTION public.join_trip(invite_code text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid text:=public.app_user_id(); tid text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required' USING ERRCODE='42501'; END IF;
  SELECT id INTO tid FROM public.trips WHERE "inviteCode"=invite_code;
  IF tid IS NULL THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
  INSERT INTO public.trip_members("userId","tripId") VALUES(uid,tid) ON CONFLICT("userId","tripId") DO NOTHING;
  RETURN tid;
END $$;
CREATE FUNCTION public.cast_vote(suggestion_id text,vote_value integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid text:=public.app_user_id(); tid text; previous integer;
BEGIN
  SELECT "tripId" INTO tid FROM public.suggestions WHERE id=suggestion_id FOR UPDATE;
  IF uid IS NULL OR NOT public.is_trip_member(tid) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  IF vote_value NOT IN (-1,1) OR vote_value IS NULL THEN RAISE EXCEPTION 'Invalid vote'; END IF;
  SELECT value INTO previous FROM public.votes WHERE "suggestionId"=suggestion_id AND "userId"=uid;
  IF previous=vote_value THEN
    DELETE FROM public.votes WHERE "suggestionId"=suggestion_id AND "userId"=uid;
  ELSE
    INSERT INTO public.votes("suggestionId","userId",value) VALUES(suggestion_id,uid,vote_value)
      ON CONFLICT("suggestionId","userId") DO UPDATE SET value=excluded.value;
  END IF;
  UPDATE public.suggestions SET score=(SELECT coalesce(sum(value),0) FROM public.votes WHERE "suggestionId"=suggestion_id) WHERE id=suggestion_id;
END $$;
CREATE FUNCTION public.reorder_itinerary(items jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE item jsonb; tid text;
BEGIN
  IF jsonb_typeof(items)<>'array' OR jsonb_array_length(items)>1000 THEN RAISE EXCEPTION 'Invalid items'; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(items) LOOP
    SELECT "tripId" INTO tid FROM public.itinerary_items WHERE id=item->>'id' FOR UPDATE;
    IF tid IS NULL OR NOT public.is_trip_member(tid) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
    UPDATE public.itinerary_items SET "order"=(item->>'order')::integer,"dayIndex"=(item->>'dayIndex')::integer WHERE id=item->>'id';
  END LOOP;
END $$;

CREATE FUNCTION public.save_place(payload jsonb,place_id text DEFAULT NULL) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid text:=public.app_user_id(); p public.places; tag_name text; tag_id text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required' USING ERRCODE='42501'; END IF;
  IF place_id IS NOT NULL THEN
    SELECT * INTO p FROM public.places WHERE id=place_id AND "userId"=uid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Place not found' USING ERRCODE='42501'; END IF;
  ELSE p.id=gen_random_uuid()::text; END IF;
  p.name=CASE WHEN payload ? 'name' THEN payload->>'name' ELSE p.name END;
  p.address=CASE WHEN payload ? 'address' THEN payload->>'address' ELSE p.address END;
  p.lat=CASE WHEN payload ? 'lat' THEN (payload->>'lat')::float8 ELSE p.lat END;
  p.lng=CASE WHEN payload ? 'lng' THEN (payload->>'lng')::float8 ELSE p.lng END;
  p.category=CASE WHEN payload ? 'category' THEN payload->>'category' ELSE p.category END;
  p."googlePlaceId"=CASE WHEN payload ? 'googlePlaceId' THEN payload->>'googlePlaceId' ELSE p."googlePlaceId" END;
  p."openingHours"=CASE WHEN payload ? 'openingHours' THEN payload->'openingHours' ELSE p."openingHours" END;
  p."seasonWindow"=CASE WHEN payload ? 'seasonWindow' THEN payload->'seasonWindow' ELSE p."seasonWindow" END;
  p."importSourceUrl"=CASE WHEN payload ? 'importSourceUrl' THEN payload->>'importSourceUrl' ELSE p."importSourceUrl" END;
  p."dedupeKey"=CASE WHEN p."googlePlaceId" IS NOT NULL THEN 'gpid:'||p."googlePlaceId" ELSE 'n:'||regexp_replace(lower(trim(p.name)),'\s+',' ','g')||'|'||CASE WHEN p.lat IS NULL OR p.lng IS NULL THEN 'noll' ELSE to_char(p.lat,'FM999990.000')||','||to_char(p.lng,'FM999990.000') END END;
  INSERT INTO public.places(id,"userId",name,address,lat,lng,category,"googlePlaceId","openingHours","seasonWindow","importSourceUrl","dedupeKey","hoursOverride")
    VALUES(p.id,uid,p.name,p.address,p.lat,p.lng,p.category,p."googlePlaceId",p."openingHours",p."seasonWindow",p."importSourceUrl",p."dedupeKey",coalesce(p."hoursOverride",false) OR (place_id IS NOT NULL AND payload ? 'openingHours'))
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,address=excluded.address,lat=excluded.lat,lng=excluded.lng,category=excluded.category,"googlePlaceId"=excluded."googlePlaceId","openingHours"=excluded."openingHours","seasonWindow"=excluded."seasonWindow","importSourceUrl"=excluded."importSourceUrl","dedupeKey"=excluded."dedupeKey","hoursOverride"=excluded."hoursOverride";
  IF payload ? 'tags' THEN
    DELETE FROM public.place_tags WHERE "placeId"=p.id;
    FOR tag_name IN SELECT DISTINCT jsonb_array_elements_text(payload->'tags') LOOP
      INSERT INTO public.tags("userId",name) VALUES(uid,tag_name) ON CONFLICT("userId",name) DO UPDATE SET name=excluded.name RETURNING id INTO tag_id;
      INSERT INTO public.place_tags("placeId","tagId") VALUES(p.id,tag_id);
    END LOOP;
  END IF;
  RETURN p.id;
END $$;

-- Notifications are created by trusted triggers, never by browser-supplied recipient IDs.
CREATE FUNCTION public.notify_trip() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor text; tid text; kind public."NotificationType"; body text;
BEGIN
  tid=NEW."tripId";
  IF TG_TABLE_NAME='messages' THEN actor=NEW."userId"; kind='NEW_MESSAGE'; body=left(NEW.content,60);
  ELSIF TG_TABLE_NAME='trip_members' THEN
    IF NEW.role='OWNER' THEN RETURN NEW; END IF;
    actor=NEW."userId"; kind='MEMBER_JOINED'; body='Joined the trip';
  ELSE actor=NEW."createdById"; kind=CASE WHEN TG_OP='INSERT' THEN 'ACTIVITY_ADDED'::public."NotificationType" ELSE 'ITINERARY_EDITED'::public."NotificationType" END; body=NEW.title; END IF;
  INSERT INTO public.notifications("userId","tripId",type,message)
    SELECT m."userId",tid,kind,coalesce((SELECT name FROM public.users WHERE id=coalesce(public.app_user_id(),actor)),'A member')||': '||body
    FROM public.trip_members m WHERE m."tripId"=tid AND m."userId"<>coalesce(public.app_user_id(),actor);
  RETURN NEW;
END $$;
CREATE TRIGGER notify_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER notify_member AFTER INSERT ON public.trip_members FOR EACH ROW EXECUTE FUNCTION public.notify_trip();
CREATE TRIGGER notify_item AFTER INSERT OR UPDATE ON public.itinerary_items FOR EACH ROW EXECUTE FUNCTION public.notify_trip();

-- Private topics carry invalidation signals; clients reload rows under RLS.
CREATE FUNCTION public.broadcast_trip_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE row_data jsonb; topic text;
BEGIN
  row_data=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  topic=CASE WHEN TG_TABLE_NAME='notifications' THEN 'user:'||(row_data->>'userId') ELSE 'trip:'||(row_data->>'tripId') END;
  PERFORM realtime.send(jsonb_build_object('table',TG_TABLE_NAME),'refresh',topic,true);
  RETURN NULL;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['itinerary_items','messages','suggestions','notifications','trip_members'] LOOP
    EXECUTE format('CREATE TRIGGER broadcast_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.broadcast_trip_change()',t);
  END LOOP;
END $$;
CREATE POLICY app_realtime_read ON realtime.messages FOR SELECT TO authenticated USING(
  (realtime.topic()='user:'||public.app_user_id()) OR
  (split_part(realtime.topic(),':',1)='trip' AND public.is_trip_member(substring(realtime.topic() FROM 6))));
CREATE POLICY app_realtime_write ON realtime.messages FOR INSERT TO authenticated WITH CHECK(
  split_part(realtime.topic(),':',1)='trip' AND public.is_trip_member(substring(realtime.topic() FROM 6)));

-- SECURITY DEFINER helpers cannot be executed by anonymous users.
REVOKE ALL ON FUNCTION public.ensure_profile() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('app_user_id','is_trip_member','shares_trip','my_profile','create_trip','join_trip','cast_vote','reorder_itinerary','save_place') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon',f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);
  END LOOP;
END $$;
COMMIT;
