import { itineraryApi } from '@/lib/api/itinerary';
import { placesApi } from '@/lib/api/places';
import { tripsApi } from '@/lib/api/trips';
import {
  ACTIVE_TRIP_CACHE_VERSION,
  readActiveTripCache,
  writeActiveTripCache,
  type ActiveTripSnapshot,
} from '@/lib/cache';
import type { Place } from '@/types/place';

/** Fetch trip + itinerary + linked places and persist as the active offline snapshot. */
export async function syncActiveTrip(
  tripId: string
): Promise<ActiveTripSnapshot> {
  const tripRes = await tripsApi.get(tripId);
  const itineraryRes = await itineraryApi.list(tripId);
  const placeIds = [
    ...new Set(
      itineraryRes.data
        .map((item) => item.placeId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    ),
  ];

  const places: Place[] = [];
  await Promise.all(
    placeIds.map(async (placeId) => {
      try {
        const placeRes = await placesApi.get(placeId);
        places.push(placeRes.data);
      } catch {
        // Skip unresolved places so a single bad id does not block the cache.
      }
    })
  );

  const snapshot: ActiveTripSnapshot = {
    version: ACTIVE_TRIP_CACHE_VERSION,
    tripId,
    syncedAt: new Date().toISOString(),
    trip: tripRes.data,
    itinerary: itineraryRes.data,
    places,
  };
  await writeActiveTripCache(snapshot);
  return snapshot;
}

/**
 * Re-sync whatever trip is currently cached when the network is available.
 * No-op when there is no fresh cache entry.
 */
export async function refreshCachedActiveTrip(): Promise<ActiveTripSnapshot | null> {
  const existing = await readActiveTripCache();
  if (!existing) return null;
  try {
    return await syncActiveTrip(existing.tripId);
  } catch {
    return existing;
  }
}
