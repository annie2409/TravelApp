import type { MapPinCandidate } from './types';

/** Minimal itinerary shape needed for map pins (avoids importing feature types). */
export type ItineraryMapSource = {
  id: string;
  title: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  dayIndex: number;
  order: number;
  date?: string | null;
  transportMode?: string | null;
  category?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  status?: string | null;
  notes?: string | null;
};

/** Place coords lookup used when an itinerary row lacks lat/lng but has placeId. */
export type PlaceCoordSource = {
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  name?: string;
};

export function candidatesFromItinerary(
  items: ItineraryMapSource[]
): MapPinCandidate[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    location: item.location,
    lat: item.lat,
    lng: item.lng,
    placeId: item.placeId,
    dayIndex: item.dayIndex,
    order: item.order,
    date: item.date,
    transportMode: item.transportMode,
    category: item.category,
    startTime: item.startTime,
    endTime: item.endTime,
    status: item.status,
    notes: item.notes,
  }));
}

/**
 * Fill missing coordinates from the places library when `placeId` is set.
 * Failures for individual places are ignored so one bad lookup does not blank the map.
 */
export async function enrichCandidatesWithPlaces(
  candidates: MapPinCandidate[],
  getPlace: (placeId: string) => Promise<PlaceCoordSource | null>
): Promise<MapPinCandidate[]> {
  const needsPlace = candidates.filter(
    (c) =>
      c.placeId &&
      (typeof c.lat !== 'number' ||
        !Number.isFinite(c.lat) ||
        typeof c.lng !== 'number' ||
        !Number.isFinite(c.lng))
  );
  if (needsPlace.length === 0) return candidates;

  const uniqueIds = [...new Set(needsPlace.map((c) => c.placeId!))];
  const placeById = new Map<string, PlaceCoordSource>();

  await Promise.all(
    uniqueIds.map(async (id) => {
      try {
        const place = await getPlace(id);
        if (place) placeById.set(id, place);
      } catch {
        // Skip — keep the itinerary row without coords.
      }
    })
  );

  return candidates.map((c) => {
    if (!c.placeId) return c;
    const place = placeById.get(c.placeId);
    if (!place) return c;
    const lat =
      typeof c.lat === 'number' && Number.isFinite(c.lat) ? c.lat : place.lat;
    const lng =
      typeof c.lng === 'number' && Number.isFinite(c.lng) ? c.lng : place.lng;
    return {
      ...c,
      lat: lat ?? null,
      lng: lng ?? null,
      location: c.location || place.address || place.name || null,
    };
  });
}
