import { fetchProfile } from '@/lib/auth/session';
import { getSupabase } from '@/lib/supabase';

export type PlaceList = {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: { items: number };
};

async function result<T>(
  query: PromiseLike<{
    data: T | null;
    error: { message: string; code?: string } | null;
  }>
): Promise<{ data: T }> {
  const { data, error } = await query;
  if (error) {
    if (error.code === '42501') {
      throw new Error('You do not have permission to do that.');
    }
    if (error.code === '23505') {
      throw new Error('This record already exists.');
    }
    throw new Error(error.message);
  }
  return { data: data as T };
}

async function rpcString(
  name: string,
  args?: Record<string, unknown>
): Promise<string> {
  const { data } = await result<unknown>(
    args ? getSupabase().rpc(name, args) : getSupabase().rpc(name)
  );
  if (typeof data !== 'string') {
    throw new Error('Unexpected database response.');
  }
  return data;
}

type PlaceListRow = PlaceList & { items?: { count: number }[] };

// Private lists use a stable key across trip renames and devices. Only
// place_list_items are removed when a traveler takes a place off a shortlist.
export function tripListId(userId: string, tripId: string) {
  return 'trip:' + JSON.stringify([userId, tripId]);
}

export const placeListsApi = {
  addToTrip: async (userId: string, tripId: string, placeId: string | string[]) => {
    const id = tripListId(userId, tripId);
    await result(
      getSupabase().from('place_lists').upsert(
        { id, userId, name: 'Trip · ' + tripId },
        { onConflict: 'id', ignoreDuplicates: true }
      )
    );
    return placeListsApi.addPlaces(id, Array.isArray(placeId) ? [...new Set(placeId)] : [placeId]);
  },

  removeFromTrip: (userId: string, tripId: string, placeId: string) =>
    result(
      getSupabase().from('place_list_items').delete()
        .eq('listId', tripListId(userId, tripId))
        .eq('placeId', placeId)
    ),

  list: async () => {
    await rpcString('ensure_want_to_go_list');
    const { data } = await result(
      getSupabase()
        .from('place_lists')
        .select('*,items:place_list_items(count)')
        .not('id', 'like', 'trip:%')
        .order('name')
        .returns<PlaceListRow[]>()
    );
    return {
      data: data.map((row) => ({
        id: row.id,
        userId: row.userId,
        name: row.name,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        _count: { items: row.items?.[0]?.count ?? 0 },
      })),
    };
  },

  create: async (name: string) => {
    const profile = await fetchProfile();
    return result(
      getSupabase()
        .from('place_lists')
        .insert({ name: name.trim(), userId: profile.id })
        .select('*')
        .single<PlaceList>()
    );
  },

  addPlaces: async (listId: string, placeIds: string[]) => {
    if (!placeIds.length) return { data: null };
    const rows = placeIds.map((placeId) => ({ listId, placeId }));
    return result(
      getSupabase()
        .from('place_list_items')
        .upsert(rows, { onConflict: 'listId,placeId', ignoreDuplicates: true })
    );
  },

  placeIds: async (listId: string) => {
    const { data } = await result(
      getSupabase()
        .from('place_list_items')
        .select('placeId')
        .eq('listId', listId)
        .returns<{ placeId: string }[]>()
    );
    return { data: data.map((r) => r.placeId) };
  },
};

export async function extractYoutube(url: string) {
  const origin = process.env.EXPO_PUBLIC_WEB_ORIGIN?.replace(/\/$/, '');
  if (!origin) {
    throw new Error(
      'Set EXPO_PUBLIC_WEB_ORIGIN to the WanderSync web host to import from YouTube.'
    );
  }
  const { data: sessionData } = await getSupabase().auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('Sign-in required.');
  const res = await fetch(`${origin}/api/youtube/extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof json.error === 'string' ? json.error : 'Could not extract locations.'
    );
  }
  return json;
}
