import type { ItineraryItem } from '@/types/itinerary';
import type { Place } from '@/types/place';
import type { Trip } from '@/types/trip';

/** Schema version for durable active-trip snapshots. */
export const ACTIVE_TRIP_CACHE_VERSION = 1 as const;

/**
 * NFR: active trip read-only available for 14 days post-last-sync.
 * PRD F9.1 covers the active trip window; expiry is sync-relative.
 */
export const ACTIVE_TRIP_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export type ActiveTripSnapshot = {
  version: typeof ACTIVE_TRIP_CACHE_VERSION;
  tripId: string;
  syncedAt: string;
  trip: Trip;
  itinerary: ItineraryItem[];
  /** Places referenced by itinerary `placeId` (coords/notes for offline map). */
  places: Place[];
};

export type CacheSource = 'network' | 'cache';
