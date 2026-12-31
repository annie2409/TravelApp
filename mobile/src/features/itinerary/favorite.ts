import { located } from '../../lib/legMinutes.ts';
import { dedupeKey } from '../../lib/placeParser.ts';
import type { ItineraryItem } from '../../types/itinerary';
import type { CreatePlacePayload, Place } from '../../types/place';

// Never copy notes, schedule, budget or other activity information into the library.
export function favoriteDraft(item: ItineraryItem): CreatePlacePayload | null {
  const address = item.location?.trim() || undefined;
  const googlePlaceId = item.placeId?.trim() || undefined;
  const name = item.title.trim() || address;
  if (!name || (!address && !googlePlaceId && !located(item))) return null;
  return {
    name, address, googlePlaceId, category: item.category?.trim() || undefined,
    ...(located(item) ? { lat: item.lat, lng: item.lng } : {}),
  };
}

export function favoriteLookup(library: Place[], userId: string) {
  const index = new Map<string, Place>();
  for (const place of library) {
    if (place.userId !== userId) continue;
    index.set('id:' + place.id, place);
    index.set(dedupeKey(place), place);
  }
  return (draft: CreatePlacePayload) =>
    (draft.googlePlaceId ? index.get('id:' + draft.googlePlaceId) : undefined) ?? index.get(dedupeKey(draft));
}
