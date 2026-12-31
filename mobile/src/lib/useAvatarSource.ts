import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useAuthStore } from '@/features/auth/authStore';

// Many messages can show the same author. Share only concurrent reads within
// one session, so future views still check current trip permissions.
const pending = new Map<string, Promise<string | null>>();

async function readPhoto(id: string) {
  const { data, error } = await getSupabase().rpc('read_profile_photo', { photo_id: id });
  return !error && typeof data === 'string' && data ? `data:image/jpeg;base64,${data}` : null;
}

export function useAvatarSource(avatar?: string | null) {
  const viewer = useAuthStore(s => s.user?.id);
  const id = avatar?.startsWith('photo:') ? avatar.slice(6) : null;
  const key = id && viewer ? `${viewer}:${id}` : null;
  const [photo, setPhoto] = useState<{ key: string; src: string | null }>();
  const [failed, setFailed] = useState<string>();

  useEffect(() => {
    if (!id || !key) return;
    let active = true;
    let request = pending.get(key);
    if (!request) {
      request = readPhoto(id).catch(() => null).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    request.then(src => { if (active) setPhoto({ key, src }); });
    return () => { active = false; };
  }, [id, key]);

  const legacyOrPreview = avatar && /^(https?:\/\/|data:image\/jpeg;base64,)/i.test(avatar) ? avatar : null;
  const src = id ? (photo?.key === key ? photo.src : null) : legacyOrPreview;
  return { src: src && failed !== src ? src : null, onError: () => setFailed(src ?? undefined) };
}
