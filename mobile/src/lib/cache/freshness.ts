import {
  ACTIVE_TRIP_CACHE_TTL_MS,
  ACTIVE_TRIP_CACHE_VERSION,
  type ActiveTripSnapshot,
} from '@/lib/cache/types';

/** True when `syncedAt` is within the offline TTL window. */
export function isSyncedAtFresh(
  syncedAt: string,
  nowMs: number = Date.now(),
  ttlMs: number = ACTIVE_TRIP_CACHE_TTL_MS
): boolean {
  const syncedMs = Date.parse(syncedAt);
  if (!Number.isFinite(syncedMs)) return false;
  return nowMs - syncedMs <= ttlMs;
}

/** Validate shape + TTL for a parsed snapshot. */
export function isUsableSnapshot(
  value: unknown,
  nowMs: number = Date.now()
): value is ActiveTripSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snap = value as Partial<ActiveTripSnapshot>;
  if (snap.version !== ACTIVE_TRIP_CACHE_VERSION) return false;
  if (typeof snap.tripId !== 'string' || !snap.tripId) return false;
  if (typeof snap.syncedAt !== 'string' || !snap.syncedAt) return false;
  if (!snap.trip || typeof snap.trip !== 'object') return false;
  if (!Array.isArray(snap.itinerary) || !Array.isArray(snap.places)) return false;
  return isSyncedAtFresh(snap.syncedAt, nowMs);
}
