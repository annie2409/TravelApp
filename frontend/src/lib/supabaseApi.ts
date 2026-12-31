import { inferCategory } from '@/lib/placeGroups';
import { previewMapLink, type MapPreview } from '@/lib/mapImport';
import { getMagicLinkSender, getSupabase } from './supabase';
import { resolvePlaceFromInput } from './placeOptions';
import { dedupeKey, extractUrlAndShareTitle, resolveActivityTitle } from './placeParser';
import { decodeFallbackShareToken, isFallbackShareToken } from './shareSnapshot';
import type {
  User,
  Trip,
  TripMember,
  ItineraryItem,
  Message,
  Suggestion,
  Notification,
  TripComment,
  Place,
  PlaceNote,
  PlaceList,
  SharedTripPreview,
  TripInvitePreview,
  TripJoinRequest,
} from '@/types';

const profileColumns = 'id,email,name,avatar';
const tripColumns = `*,owner:users!trips_ownerId_fkey(${profileColumns}),members:trip_members(*,user:users(${profileColumns})),itineraryItems:itinerary_items(count),messages:messages(count)`;
const itemColumns = `*,createdBy:users(${profileColumns})`;
const messageColumns = `*,user:users(${profileColumns})`;
const suggestionColumns = `*,user:users(${profileColumns}),votes(*,user:users(${profileColumns}))`;
const placeColumns = '*,tags:place_tags(tag:tags(*)),notes:place_notes(*)';

export async function result<T>(query: PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>): Promise<{ data: T }> {
  const { data, error } = await query;
  if (error) {
    if (error.code === '42501') throw new Error('You do not have permission to do that.');
    if (error.code === '23505') throw new Error('This record already exists.');
    throw new Error(error.message);
  }
  return { data: data as T };
}

async function rpcString(name: string, args: Record<string, unknown>): Promise<string> {
  const { data } = await result<unknown>(getSupabase().rpc(name, args));
  if (typeof data !== 'string') throw new Error('Unexpected database response.');
  return data;
}

export async function supabaseProfile(): Promise<User> {
  const { data } = await result<unknown>(getSupabase().rpc('my_profile'));
  if (!Array.isArray(data) || !data[0]) throw new Error('Unable to load your account. Please sign in again.');
  const profile = data[0] as Partial<User>;
  if (typeof profile.id !== 'string' || typeof profile.email !== 'string' || typeof profile.name !== 'string') throw new Error('Invalid account profile.');
  return { id: profile.id, email: profile.email, name: profile.name, avatar: profile.avatar };
}

export async function supabaseSession() {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Please sign in again.');
  return { data: { user: await supabaseProfile(), token: data.session.access_token } };
}

const signInCallbackUrl = () => new URL('/login/verify', window.location.origin).href;

export async function startSupabaseOAuth(): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: signInCallbackUrl() },
  });
  if (error) throw new Error('Unable to start sign-in. Please try again or use an email magic link.');
}

export async function completeSupabaseSignIn() {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const params = [url.searchParams, fragment];
  if (params.some(p => p.get('error') === 'access_denied' || p.get('error_code') === 'access_denied')) {
    throw new Error('Sign-in was declined. Please try again or use an email magic link.');
  }
  const invalidLink = 'Please sign in again. This sign-in link is invalid or expired.';
  if (params.some(p => p.has('error') || p.has('error_description') || p.has('error_code'))) {
    throw new Error(invalidLink);
  }
  const code = url.searchParams.get('code');
  const accessToken = fragment.get('access_token');
  const refreshToken = fragment.get('refresh_token');
  // Email links carry a session that Supabase verifies; Google returns a one-time PKCE code.
  let signIn;
  if (code) {
    signIn = getSupabase().auth.exchangeCodeForSession(code);
  } else if (accessToken && refreshToken) {
    signIn = getSupabase().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  } else {
    throw new Error(invalidLink);
  }
  const { data, error } = await signIn;
  if (error || !data.session) throw new Error(invalidLink);
  return { data: { user: await supabaseProfile(), token: data.session.access_token } };
}

export const supabaseAuthApi = {
  requestMagicLink: async (email: string) => {
    const { error } = await getMagicLinkSender().auth.signInWithOtp({ email, options: { emailRedirectTo: signInCallbackUrl() } });
    if (error) throw error;
    return { data: { success: true } };
  },
  me: async () => ({ data: await supabaseProfile() }),
  updateProfile: async (data: { email: string; name: string; photo?: string | null }) => {
    const user = await supabaseProfile();
    if (data.email !== user.email) {
      const { error } = await getSupabase().auth.updateUser({ email: data.email }, { emailRedirectTo: signInCallbackUrl() });
      if (error) throw error;
      // Auth confirms the new email before the public profile can change.
    }
    if (data.photo !== undefined) {
      const { data: profile, error } = await getSupabase()
        .rpc('save_profile_photo', { profile_name: data.name, photo_base64: data.photo })
        .single<User>();
      if (error || !profile) throw new Error('Could not save your profile photo. Please try again.');
      return { data: profile };
    }
    return result(getSupabase().from('users').update({ name: data.name }).eq('id', user.id).select(profileColumns).single<User>());
  },
};

type TripRow = Trip & { itineraryItems: { count: number }[]; messages: { count: number }[] };
function tripRow(row: TripRow): Trip {
  return { ...row, _count: { itineraryItems: row.itineraryItems?.[0]?.count ?? 0, messages: row.messages?.[0]?.count ?? 0 } };
}
export const supabaseTripsApi = {
  list: async () => {
    const { data } = await result(getSupabase().from('trips').select(tripColumns).order('updatedAt', { ascending: false }).returns<TripRow[]>());
    return { data: data.map(tripRow) };
  },
  get: async (id: string) => {
    const { data } = await result(getSupabase().from('trips').select(tripColumns).eq('id', id).single<TripRow>());
    return { data: tripRow(data) };
  },
  copy: (sourceId: string, shareToken?: string) =>
    rpcString('copy_itinerary', { source_id: sourceId, share_token: shareToken ?? null }),
  create: async (payload: unknown) => {
    const id = await rpcString('create_trip', { payload });
    return supabaseTripsApi.get(id);
  },
  update: (id: string, data: unknown) => result(getSupabase().from('trips').update(record(data)).eq('id', id).select('*').single<Trip>()),
  delete: (id: string) => result(getSupabase().from('trips').delete().eq('id', id)),
  join: async (inviteCode: string) => {
    const data = await rpcString('join_trip', { invite_code: inviteCode });
    return { data: { tripId: data } };
  },
  members: (id: string) => result(getSupabase().from('trip_members').select(`*,user:users(${profileColumns})`).eq('tripId', id).returns<TripMember[]>()),
  getShared: async (shareToken: string): Promise<{ data: SharedTripPreview }> => {
    if (isFallbackShareToken(shareToken)) {
      const decoded = decodeFallbackShareToken(shareToken);
      if (!decoded) throw new Error('Invalid or expired share link');
      try {
        const { data: sessionData } = await getSupabase().auth.getSession();
        if (sessionData.session) {
          const tripRes = await supabaseTripsApi.get(decoded.id);
          if (tripRes.data?.id) {
            return { data: { ...decoded, isMember: true } };
          }
        }
      } catch {
        // Non-members cannot read private trip rows; keep read-only snapshot.
      }
      return { data: decoded };
    }
    const { data } = await result<SharedTripPreview>(
      getSupabase().rpc('get_shared_trip', { share_token: shareToken })
    );
    if (!data || typeof data.id !== 'string' || typeof data.name !== 'string') {
      throw new Error('Invalid or expired share link');
    }
    return {
      data: {
        ...data,
        itineraryItems: Array.isArray(data.itineraryItems) ? data.itineraryItems : [],
      },
    };
  },
  previewInvite: async (inviteCode: string): Promise<{ data: TripInvitePreview | null }> => {
    const { data, error } = await getSupabase().rpc('preview_trip_invite', {
      invite_code: inviteCode,
    });
    if (error) {
      if (error.code === 'PGRST202') return { data: null };
      throw new Error(error.message || 'Invalid or expired invite link');
    }
    return { data: (data ?? null) as TripInvitePreview | null };
  },
  requestToJoin: async (
    shareToken: string,
    note?: string
  ): Promise<{ data: { tripId: string; requestId?: string; status: 'PENDING' | 'ALREADY_MEMBER' } }> => {
    if (isFallbackShareToken(shareToken)) {
      throw new Error('Trip join requests require the latest database update.');
    }
    const { data, error } = await getSupabase().rpc('request_to_join_trip', {
      share_token: shareToken,
      request_note: note?.trim() ? note.trim() : null,
    });
    if (error) {
      if (error.code === 'PGRST202') {
        throw new Error('Trip join requests require the latest database update.');
      }
      if (error.code === '42501') {
        throw new Error('Please sign in to request edit access.');
      }
      throw new Error(error.message || 'Could not send join request.');
    }
    return {
      data: data as { tripId: string; requestId?: string; status: 'PENDING' | 'ALREADY_MEMBER' },
    };
  },
  listJoinRequests: async (tripId: string): Promise<{ data: TripJoinRequest[] }> => {
    const { data, error } = await getSupabase().rpc('list_trip_join_requests', {
      trip_id: tripId,
    });
    if (error) {
      if (error.code === 'PGRST202') return { data: [] };
      await result(Promise.resolve({ data, error }));
    }
    return { data: Array.isArray(data) ? (data as TripJoinRequest[]) : [] };
  },
  respondJoinRequest: async (
    requestId: string,
    decision: 'APPROVE' | 'DECLINE'
  ): Promise<{ data: { tripId: string; requestId: string; status: 'APPROVED' | 'DECLINED' } }> => {
    const { data } = await result<{
      tripId: string;
      requestId: string;
      status: 'APPROVED' | 'DECLINED';
    }>(
      getSupabase().rpc('respond_trip_join_request', {
        request_id: requestId,
        decision,
      })
    );
    return { data };
  },
};

function record(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid form data.');
  return data as Record<string, unknown>;
}

function itemData(data: unknown): Record<string, unknown> {
  const value = { ...record(data) };
  if (value.date === '') value.date = null;
  if (
    typeof value.title === 'string' &&
    !value.title.trim() &&
    typeof value.location === 'string' &&
    value.location.trim()
  ) {
    value.title = resolveActivityTitle({
      title: value.title,
      location: value.location,
    });
  }
  return value;
}

const LOCAL_TZ_STORAGE_KEY = 'wandersync:activity-tz-v1';
type StoredTzEntry = { timeZone: string | null; timeZoneManual: boolean };
const memoryTzOverrides = new Map<string, StoredTzEntry>();
let dbSupportsTimeZoneColumns: boolean | null = null;

function readStoredTzMap(): Record<string, StoredTzEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_TZ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, StoredTzEntry>;
    }
  } catch {
    // Ignore storage access errors
  }
  return {};
}

function saveStoredTzEntry(itemId: string, entry: StoredTzEntry): void {
  memoryTzOverrides.set(itemId, entry);
  if (typeof window === 'undefined') return;
  try {
    const map = readStoredTzMap();
    map[itemId] = entry;
    window.localStorage.setItem(LOCAL_TZ_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function getStoredTzEntry(itemId: string): StoredTzEntry | undefined {
  const inMem = memoryTzOverrides.get(itemId);
  if (inMem) return inMem;
  const fromStorage = readStoredTzMap()[itemId];
  if (fromStorage) {
    memoryTzOverrides.set(itemId, fromStorage);
    return fromStorage;
  }
  return undefined;
}

function mergeStoredTimeZone(item: ItineraryItem): ItineraryItem {
  if (!item || typeof item.id !== 'string') return item;
  if (item.timeZone !== undefined && item.timeZone !== null) {
    return item;
  }
  const cached = getStoredTzEntry(item.id);
  if (!cached) return item;
  return {
    ...item,
    timeZone: cached.timeZone,
    timeZoneManual: cached.timeZoneManual,
  };
}

function isMissingTimeZoneColumnError(
  error: { message?: string; code?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === 'PGRST204' || error.code === '42703') return true;
  const msg = String(error.message ?? '');
  return /timeZone/i.test(msg) && (/column/i.test(msg) || /schema cache/i.test(msg));
}

function stripTimeZoneFields(payload: Record<string, unknown>): {
  stripped: Record<string, unknown>;
  tzEntry: StoredTzEntry | null;
} {
  const hasTz = 'timeZone' in payload || 'timeZoneManual' in payload;
  if (!hasTz) return { stripped: payload, tzEntry: null };
  const { timeZone, timeZoneManual, ...rest } = payload;
  return {
    stripped: rest,
    tzEntry: {
      timeZone: typeof timeZone === 'string' && timeZone.trim() ? timeZone.trim() : null,
      timeZoneManual: Boolean(timeZoneManual),
    },
  };
}

export function resetItineraryTimeZoneSupportCacheForTests(): void {
  dbSupportsTimeZoneColumns = null;
  memoryTzOverrides.clear();
}

export const supabaseItineraryApi = {
  list: async (tripId: string) => {
    const res = await result(
      getSupabase()
        .from('itinerary_items')
        .select(itemColumns)
        .eq('tripId', tripId)
        .order('dayIndex')
        .order('order')
        .returns<ItineraryItem[]>()
    );
    return { data: res.data.map(mergeStoredTimeZone) };
  },
  create: async (data: unknown) => {
    const prepared = {
      // Keep unset legs distinct from a deliberate Walking choice on older databases.
      transportMode: null,
      ...itemData(data),
      createdById: (await supabaseProfile()).id,
    };
    const { stripped, tzEntry } = stripTimeZoneFields(prepared);

    if (tzEntry && dbSupportsTimeZoneColumns === false) {
      const fallbackRes = await result(
        getSupabase()
          .from('itinerary_items')
          .insert(stripped)
          .select(itemColumns)
          .single<ItineraryItem>()
      );
      saveStoredTzEntry(fallbackRes.data.id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    const initial = await getSupabase()
      .from('itinerary_items')
      .insert(prepared)
      .select(itemColumns)
      .single<ItineraryItem>();

    if (initial.error && tzEntry && isMissingTimeZoneColumnError(initial.error)) {
      dbSupportsTimeZoneColumns = false;
      const fallbackRes = await result(
        getSupabase()
          .from('itinerary_items')
          .insert(stripped)
          .select(itemColumns)
          .single<ItineraryItem>()
      );
      saveStoredTzEntry(fallbackRes.data.id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    if (!initial.error && tzEntry) {
      dbSupportsTimeZoneColumns = true;
    }
    const confirmed = await result(Promise.resolve(initial));
    if (tzEntry) saveStoredTzEntry(confirmed.data.id, tzEntry);
    return { data: mergeStoredTimeZone(confirmed.data) };
  },
  update: async (id: string, data: unknown) => {
    const prepared = itemData(data);
    const { stripped, tzEntry } = stripTimeZoneFields(prepared);

    if (tzEntry && dbSupportsTimeZoneColumns === false) {
      const fallbackRes = await result(
        getSupabase()
          .from('itinerary_items')
          .update(stripped)
          .eq('id', id)
          .select(itemColumns)
          .single<ItineraryItem>()
      );
      saveStoredTzEntry(id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    const initial = await getSupabase()
      .from('itinerary_items')
      .update(prepared)
      .eq('id', id)
      .select(itemColumns)
      .single<ItineraryItem>();

    if (initial.error && tzEntry && isMissingTimeZoneColumnError(initial.error)) {
      dbSupportsTimeZoneColumns = false;
      const fallbackRes = await result(
        getSupabase()
          .from('itinerary_items')
          .update(stripped)
          .eq('id', id)
          .select(itemColumns)
          .single<ItineraryItem>()
      );
      saveStoredTzEntry(id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    if (!initial.error && tzEntry) {
      dbSupportsTimeZoneColumns = true;
    }
    const confirmed = await result(Promise.resolve(initial));
    if (tzEntry) saveStoredTzEntry(id, tzEntry);
    return { data: mergeStoredTimeZone(confirmed.data) };
  },
  delete: (id: string) => result(getSupabase().from('itinerary_items').delete().eq('id', id)),
  reorder: (items: { id: string; order: number; dayIndex: number }[]) => result(getSupabase().rpc('reorder_itinerary', { items })),
};
export const supabaseChatApi = {
  messages: async (tripId: string, params?: { limit?: number; before?: string }) => {
    let query = getSupabase().from('messages').select(messageColumns).eq('tripId', tripId).order('createdAt', { ascending: false }).limit(Math.max(1, Math.min(params?.limit ?? 50, 200)));
    if (params?.before) query = query.lt('createdAt', params.before);
    const { data } = await result(query.returns<Message[]>());
    return { data: data.reverse() };
  },
  send: async (tripId: string, content: string) => result(getSupabase().from('messages').insert({ tripId, content: content.trim(), userId: (await supabaseProfile()).id }).select(messageColumns).single<Message>()),
};
export const supabaseVotingApi = {
  list: (tripId: string) => result(getSupabase().from('suggestions').select(suggestionColumns).eq('tripId', tripId).order('score', { ascending: false }).returns<Suggestion[]>()),
  create: async (data: unknown) => result(getSupabase().from('suggestions').insert({ ...record(data), userId: (await supabaseProfile()).id }).select(suggestionColumns).single<Suggestion>()),
  vote: async (id: string, value: 1 | -1) => {
    await result(getSupabase().rpc('cast_vote', { suggestion_id: id, vote_value: value }));
    return result(getSupabase().from('suggestions').select(suggestionColumns).eq('id', id).single<Suggestion>());
  },
  delete: (id: string) => result(getSupabase().from('suggestions').delete().eq('id', id)),
};
type CommentKind = 'activity' | 'suggestion';
export type CommentCounts = { kind: CommentKind; targetId: string; total: number; unread: number };

const commentTarget = (kind: CommentKind) => kind === 'activity' ? 'itemId' : 'suggestionId';

export const supabaseCommentsApi = {
  counts: (tripId: string) => result<CommentCounts[]>(
    getSupabase().rpc('trip_comment_counts', { trip_id: tripId })),
  markRead: (commentId: string) => result(getSupabase().rpc('mark_trip_comments_read', { comment_id: commentId })),
  list: async (tripId: string, kind: CommentKind, targetId: string) => {
    const { data } = await result(getSupabase().from('trip_comments')
      .select('id,content,createdAt,user:users(id,name)').eq('tripId', tripId).eq(commentTarget(kind), targetId)
      .order('createdAt', { ascending: false }).order('id', { ascending: false }).limit(100).returns<TripComment[]>());
    return { data: data.reverse() };
  },
  create: (tripId: string, kind: CommentKind, targetId: string, content: string) =>
    result(getSupabase().from('trip_comments').insert({ tripId, [commentTarget(kind)]: targetId, content })),
};

export const supabaseNotificationsApi = {
  list: async () => {
    const unread: Notification[] = [];
    const pageSize = 500;
    let page: Notification[];
    do {
      const response = await result(getSupabase().from('notifications').select('*').eq('read', false)
        .order('createdAt', { ascending: false }).order('id', { ascending: false })
        .range(unread.length, unread.length + pageSize - 1).returns<Notification[]>());
      page = response.data;
      unread.push(...page);
    } while (page.length === pageSize);
    const recent = await result(getSupabase().from('notifications').select('*').eq('read', true)
      .order('createdAt', { ascending: false }).limit(50).returns<Notification[]>());
    return { data: [...unread, ...recent.data].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
  },
  readAll: () => result(getSupabase().from('notifications').update({ read: true }).eq('read', false)),
  read: (id: string) => result(getSupabase().from('notifications').update({ read: true }).eq('id', id)),
};

type MapPlaceInput = Pick<Place, 'name' | 'lat' | 'lng' | 'googlePlaceId' | 'category' | 'address' | 'importSourceUrl'> & {
  tags?: string[];
};

// Reuse the owner's library row without overwriting its edits, notes or tags.
async function saveMapPlace(payload: MapPlaceInput): Promise<{ data: Place; existing: boolean }> {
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
  const { data } = await supabasePlacesApi.get(id);
  return { data, existing: false };
}

export const supabasePlacesApi = {
  list: async (params?: { q?: string; tag?: string }) => {
    const { data } = await result(getSupabase().from('places').select(placeColumns).order('updatedAt', { ascending: false }).returns<Place[]>());
    const q = params?.q?.toLowerCase();
    return { data: data.filter(p => (!q || [p.name, p.address, ...(p.notes ?? []).map(n => n.body)].some(v => v?.toLowerCase().includes(q))) && (!params?.tag || p.tags?.some(t => t.tag.name === params.tag))).map(p => ({ ...p, _count: { notes: p.notes?.length ?? 0 } })) };
  },
  get: (id: string) => result(getSupabase().from('places').select(placeColumns).eq('id', id).single<Place>()),
  create: async (payload: unknown) => {
    const fields = record(payload);
    if (!fields.category && typeof fields.name === 'string') {
      payload = { ...fields, category: inferCategory(fields.name) };
    }
    const data = await rpcString('save_place', { payload });
    return supabasePlacesApi.get(data);
  },
  update: async (id: string, payload: unknown) => {
    const data = await rpcString('save_place', { payload, place_id: id });
    return supabasePlacesApi.get(data);
  },
  importUrl: async (data: {
    reuseExisting?: boolean;
    url: string;
    hint?: Record<string, unknown>;
    preview?: Promise<MapPreview | null>;
  }) => {
    const { url } = extractUrlAndShareTitle(data.url);
    if (!url) throw new Error('Paste a map link to continue.');
    const resolved = await (data.preview ?? previewMapLink(data.url, resolvePlaceFromInput));
    if (!resolved) throw new Error('Check the map link and try again.');
    const hint = data.hint ? record(data.hint) : {};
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
    if (data.reuseExisting) {
      const { data: place } = await saveMapPlace(payload);
      return { data: place };
    }
    return supabasePlacesApi.create(payload);
  },

  importBatch: async (payloads: MapPlaceInput[]) => {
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

  delete: (id: string) => result(getSupabase().from('places').delete().eq('id', id)),
};
/** Fetch public My Maps KML via the App Hosting route (auth required). */
export async function fetchMapsListImport(url: string) {
  const { data: sessionData } = await getSupabase().auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('Sign-in required.');
  const res = await fetch('/api/maps/import-list', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    candidates?: unknown;
    warnings?: string[];
    source?: string;
  };
  if (!res.ok) {
    throw new Error(
      typeof json.error === 'string' ? json.error : 'Could not import that Maps list URL.'
    );
  }
  return json;
}

export const supabasePlaceNotesApi = {
  list: (placeId: string) => result(getSupabase().from('place_notes').select('*').eq('placeId', placeId).order('createdAt', { ascending: false }).returns<PlaceNote[]>()),
  create: async (placeId: string, data: { body: string; sourceUrl?: string }) => result(getSupabase().from('place_notes').insert({ ...data, placeId, userId: (await supabaseProfile()).id }).select('*').single<PlaceNote>()),
  update: (id: string, data: { body?: string; sourceUrl?: string }) => result(getSupabase().from('place_notes').update(data).eq('id', id).select('*').single<PlaceNote>()),
  delete: (id: string) => result(getSupabase().from('place_notes').delete().eq('id', id)),
};

type PlaceListRow = PlaceList & { items?: { count: number }[] };

// Private lists use a stable key across trip renames and devices. Only
// place_list_items are removed when a traveler takes a place off a shortlist.
export function tripListId(userId: string, tripId: string) {
  return 'trip:' + JSON.stringify([userId, tripId]);
}

export const supabasePlaceListsApi = {
  addToTrip: async (userId: string, tripId: string, placeId: string | string[]) => {
    const id = tripListId(userId, tripId);
    await result(
      getSupabase().from('place_lists').upsert(
        { id, userId, name: 'Trip · ' + tripId },
        { onConflict: 'id', ignoreDuplicates: true }
      )
    );
    return supabasePlaceListsApi.addPlaces(id, Array.isArray(placeId) ? [...new Set(placeId)] : [placeId]);
  },

  removeFromTrip: (userId: string, tripId: string, placeId: string) =>
    result(
      getSupabase().from('place_list_items').delete()
        .eq('listId', tripListId(userId, tripId))
        .eq('placeId', placeId)
    ),

  list: async () => {
    const { data: ensured } = await result<unknown>(getSupabase().rpc('ensure_want_to_go_list'));
    if (typeof ensured !== 'string') throw new Error('Could not load place lists.');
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
    const profile = await supabaseProfile();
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
    return result(getSupabase().from('place_list_items').upsert(rows, { onConflict: 'listId,placeId', ignoreDuplicates: true }));
  },
  placeIds: async (listId: string) => {
    const { data } = await result(
      getSupabase().from('place_list_items').select('placeId').eq('listId', listId).returns<{ placeId: string }[]>()
    );
    return { data: data.map((r) => r.placeId) };
  },
};

export async function extractYoutube(url: string) {
  const { data: sessionData } = await getSupabase().auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('Sign-in required.');
  const res = await fetch('/api/youtube/extract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof json.error === 'string' ? json.error : 'Could not extract locations.');
  }
  return json;
}

/** Optional Gemini free-tier notes for day-route stops; soft-fails to empty. */
export async function fetchDayStopNotes(
  stops: Array<{ id: string; title: string; location?: string | null }>
): Promise<{ notesById: Record<string, string>; fallback: boolean; model?: string }> {
  const { data: sessionData } = await getSupabase().auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { notesById: {}, fallback: true };
  try {
    const res = await fetch('/api/ai/day-stop-notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ stops }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      notesById?: Record<string, string>;
      fallback?: boolean;
      model?: string;
    };
    if (!res.ok) return { notesById: {}, fallback: true };
    return {
      notesById: json.notesById ?? {},
      fallback: Boolean(json.fallback),
      model: json.model,
    };
  } catch {
    return { notesById: {}, fallback: true };
  }
}
