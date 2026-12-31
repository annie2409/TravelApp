import { inferCategory } from '@/lib/placeGroups';
import { previewMapLink, type MapPreview } from '@/lib/mapImport';
import { fetchProfile } from '@/lib/auth/session';
import { resolveMobilePlaceInput } from '@/lib/locationSearch';
import { dedupeKey, extractUrlAndShareTitle } from '@/lib/placeParser';
import { getSupabase } from '@/lib/supabase';
import type {
  CreatePlacePayload,
  Place,
  PlaceNote,
  UpdatePlacePayload,
} from '@/types/place';

const placeColumns = '*,tags:place_tags(tag:tags(*)),notes:place_notes(*)';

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
  args: Record<string, unknown>
): Promise<string> {
  const { data } = await result<unknown>(getSupabase().rpc(name, args));
  if (typeof data !== 'string') {
    throw new Error('Unexpected database response.');
  }
  return data;
}

function asRecord(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid form data.');
  }
  return data as Record<string, unknown>;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

// Reuse the owner's library row without overwriting its edits, notes or tags.
async function saveMapPlace(payload: CreatePlacePayload): Promise<{ data: Place; existing: boolean }> {
  const { data: id, error } = await getSupabase().rpc('save_place', {
    payload: { ...payload, category: payload.category || inferCategory(payload.name) },
  });
  if (error?.code === '23505') {
    const { data } = await result(
      getSupabase().from('places').select(placeColumns)
        .eq('dedupeKey', dedupeKey(payload)).single<Place>()
    );
    return { data, existing: true };
  }
  if (error || typeof id !== 'string') throw new Error('Could not save this place. Try again.');
  const { data } = await placesApi.get(id);
  return { data, existing: false };
}

export const placesApi = {
  saveMapPlace,
  list: async (params?: { q?: string; tag?: string }) => {
    const { data } = await result(
      getSupabase()
        .from('places')
        .select(placeColumns)
        .order('updatedAt', { ascending: false })
        .returns<Place[]>()
    );
    const q = params?.q?.toLowerCase();
    return {
      data: data
        .filter(
          (p) =>
            (!q ||
              [p.name, p.address, ...(p.notes ?? []).map((n) => n.body)].some(
                (v) => v?.toLowerCase().includes(q)
              )) &&
            (!params?.tag || p.tags?.some((t) => t.tag.name === params.tag))
        )
        .map((p) => ({
          ...p,
          _count: { notes: p.notes?.length ?? 0 },
        })),
    };
  },

  get: (id: string) =>
    result(
      getSupabase()
        .from('places')
        .select(placeColumns)
        .eq('id', id)
        .single<Place>()
    ),

  create: async (payload: CreatePlacePayload) => {
    if (!payload.category) payload = { ...payload, category: inferCategory(payload.name) };
    const id = await rpcString('save_place', { payload });
    return placesApi.get(id);
  },

  update: async (id: string, payload: UpdatePlacePayload) => {
    const placeId = await rpcString('save_place', {
      payload,
      place_id: id,
    });
    return placesApi.get(placeId);
  },

  importUrl: async (data: {
    url: string;
    hint?: Record<string, unknown>;
    preview?: Promise<MapPreview | null>;
  }) => {
    const { url } = extractUrlAndShareTitle(data.url);
    if (!url) throw new Error('Paste a map link to continue.');
    const resolved = await (data.preview ?? previewMapLink(data.url, resolveMobilePlaceInput));
    if (!resolved) throw new Error('Check the map link and try again.');
    const hint = data.hint ? asRecord(data.hint) : {};
    const name = (typeof hint.name === 'string' && hint.name.trim()) || resolved.name.trim();
    if (!name) throw new Error('Enter a place name for this link.');
    const payload = {
      address: resolved.address || undefined,
      lat: resolved.lat,
      lng: resolved.lng,
      googlePlaceId: resolved.placeId || undefined,
      category: inferCategory(name, resolved.types),
      ...hint,
      name,
      importSourceUrl: url,
    };
    const { data: place } = await saveMapPlace(payload);
    return { data: place };
  },

  importBatch: async (payloads: CreatePlacePayload[]) => {
    const created: Place[] = [];
    const existing: Place[] = [];
    const failed: { index: number; message: string }[] = [];
    for (const [index, payload] of payloads.entries()) {
      try {
        const saved = await saveMapPlace(payload);
        (saved.existing ? existing : created).push(saved.data);
      } catch (err) {
        failed.push({ index, message: err instanceof Error ? err.message : 'Import failed.' });
      }
    }
    return { data: { created, existing, skipped: existing.length, failed } };
  },

  delete: (id: string) =>
    result(getSupabase().from('places').delete().eq('id', id)),
};

export const placeNotesApi = {
  list: (placeId: string) =>
    result(
      getSupabase()
        .from('place_notes')
        .select('*')
        .eq('placeId', placeId)
        .order('createdAt', { ascending: false })
        .returns<PlaceNote[]>()
    ),

  create: async (
    placeId: string,
    data: { body: string; sourceUrl?: string }
  ) => {
    const profile = await fetchProfile();
    return result(
      getSupabase()
        .from('place_notes')
        .insert({ ...data, placeId, userId: profile.id })
        .select('*')
        .single<PlaceNote>()
    );
  },

  update: (
    id: string,
    data: { body?: string; sourceUrl?: string }
  ) =>
    result(
      getSupabase()
        .from('place_notes')
        .update(data)
        .eq('id', id)
        .select('*')
        .single<PlaceNote>()
    ),

  delete: (id: string) =>
    result(getSupabase().from('place_notes').delete().eq('id', id)),
};
