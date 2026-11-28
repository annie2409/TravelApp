import AsyncStorage from '@react-native-async-storage/async-storage';

import { isUsableSnapshot } from '@/lib/cache/freshness';
import type { ActiveTripSnapshot } from '@/lib/cache/types';

const KEY = 'wandersync.active_trip_cache';

/** Read raw cache without TTL filtering (for diagnostics / overwrite). */
export async function readActiveTripCacheRaw(): Promise<ActiveTripSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as ActiveTripSnapshot;
  } catch {
    return null;
  }
}

/** Fresh, schema-valid snapshot or null. */
export async function readActiveTripCache(
  nowMs: number = Date.now()
): Promise<ActiveTripSnapshot | null> {
  const snap = await readActiveTripCacheRaw();
  if (!isUsableSnapshot(snap, nowMs)) return null;
  return snap;
}

/** Persist the active-trip snapshot (overwrites any previous active trip). */
export async function writeActiveTripCache(
  snapshot: ActiveTripSnapshot
): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(snapshot));
}

export async function clearActiveTripCache(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Snapshot for a specific trip id when still fresh. */
export async function readActiveTripCacheForTrip(
  tripId: string,
  nowMs: number = Date.now()
): Promise<ActiveTripSnapshot | null> {
  const snap = await readActiveTripCache(nowMs);
  if (!snap || snap.tripId !== tripId) return null;
  return snap;
}
