import type { ReminderTrip } from '@/features/reminders/plan';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabaseProfile } from '@/lib/api/profile';
import { record, result } from '@/lib/api/result';
import { resolveActivityTitle } from '@/lib/placeParser';
import { getSupabase } from '@/lib/supabase';
import type {
  ItineraryItem,
  ItineraryItemInput,
  ReorderEntry,
} from '@/types/itinerary';

const profileColumns = 'id,email,name,avatar';
const itemColumns = `*,createdBy:users(${profileColumns})`;
const MOBILE_TZ_STORAGE_KEY = 'wandersync:activity-tz-v1';

type StoredTzEntry = { timeZone: string | null; timeZoneManual: boolean };
const memoryTzOverrides = new Map<string, StoredTzEntry>();
let hydratedTzStorage = false;
let dbSupportsTimeZoneColumns: boolean | null = null;

async function ensureTzCacheHydrated(): Promise<void> {
  if (hydratedTzStorage) return;
  hydratedTzStorage = true;
  try {
    const raw = await AsyncStorage.getItem(MOBILE_TZ_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [id, entry] of Object.entries(
        parsed as Record<string, StoredTzEntry>
      )) {
        if (!memoryTzOverrides.has(id) && entry && typeof entry === 'object') {
          memoryTzOverrides.set(id, {
            timeZone:
              typeof entry.timeZone === 'string' ? entry.timeZone : null,
            timeZoneManual: Boolean(entry.timeZoneManual),
          });
        }
      }
    }
  } catch {
    // Ignore AsyncStorage read errors in headless/test environments
  }
}

async function persistTzEntry(
  itemId: string,
  entry: StoredTzEntry
): Promise<void> {
  await ensureTzCacheHydrated();
  memoryTzOverrides.set(itemId, entry);
  try {
    const serialized: Record<string, StoredTzEntry> = {};
    for (const [k, v] of memoryTzOverrides.entries()) {
      serialized[k] = v;
    }
    await AsyncStorage.setItem(
      MOBILE_TZ_STORAGE_KEY,
      JSON.stringify(serialized)
    );
  } catch {
    // Ignore AsyncStorage write errors
  }
}

function mergeStoredTimeZone<T extends Pick<ItineraryItem, 'id' | 'timeZone' | 'timeZoneManual'>>(item: T): T {
  if (!item || typeof item.id !== 'string') return item;
  if (item.timeZone !== undefined && item.timeZone !== null) {
    return item;
  }
  const cached = memoryTzOverrides.get(item.id);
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
  return (
    /timeZone/i.test(msg) &&
    (/column/i.test(msg) || /schema cache/i.test(msg))
  );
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
      timeZone:
        typeof timeZone === 'string' && timeZone.trim()
          ? timeZone.trim()
          : null,
      timeZoneManual: Boolean(timeZoneManual),
    },
  };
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

export function resetMobileItineraryTimeZoneCacheForTests(): void {
  dbSupportsTimeZoneColumns = null;
  hydratedTzStorage = false;
  memoryTzOverrides.clear();
}

/** Mobile parity with web `supabaseItineraryApi`, including pre-migration timezone fallback. */
export const itineraryApi = {
  reminderTrips: async () => {
    await ensureTzCacheHydrated();
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const columns = 'id,title,date,dayIndex,startTime,lat,lng,location,status';
    const query = (fields: string) => getSupabase().from('trips')
      .select('id,name,startDate,endDate,items:itinerary_items(' + fields + ')')
      .gte('endDate', yesterday)
      .not('startDate', 'is', null)
      .not('items.startTime', 'is', null)
      .returns<ReminderTrip[]>();
    const response = await query(columns + ',timeZone,timeZoneManual');
    const { data } = await result(isMissingTimeZoneColumnError(response.error)
      ? query(columns) : Promise.resolve(response));
    return data.map(trip => ({ ...trip, items: trip.items.map(mergeStoredTimeZone) }));
  },

  list: async (tripId: string) => {
    await ensureTzCacheHydrated();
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

  create: async (data: ItineraryItemInput) => {
    await ensureTzCacheHydrated();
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
      await persistTzEntry(fallbackRes.data.id, tzEntry);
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
      await persistTzEntry(fallbackRes.data.id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    if (!initial.error && tzEntry) {
      dbSupportsTimeZoneColumns = true;
    }
    const confirmed = await result(Promise.resolve(initial));
    if (tzEntry) await persistTzEntry(confirmed.data.id, tzEntry);
    return { data: mergeStoredTimeZone(confirmed.data) };
  },

  update: async (id: string, data: ItineraryItemInput) => {
    await ensureTzCacheHydrated();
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
      await persistTzEntry(id, tzEntry);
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
      await persistTzEntry(id, tzEntry);
      return { data: mergeStoredTimeZone(fallbackRes.data) };
    }

    if (!initial.error && tzEntry) {
      dbSupportsTimeZoneColumns = true;
    }
    const confirmed = await result(Promise.resolve(initial));
    if (tzEntry) await persistTzEntry(id, tzEntry);
    return { data: mergeStoredTimeZone(confirmed.data) };
  },

  delete: (id: string) =>
    result(getSupabase().from('itinerary_items').delete().eq('id', id)),

  reorder: (items: ReorderEntry[]) =>
    result(getSupabase().rpc('reorder_itinerary', { items })),
};
