import { useMemo, useState } from 'react';
import { useSavedPlaces } from '@/components/places/useTripPlaces';
import { placeListsApi, placesApi } from '@/lib/api';
import { located } from '@/lib/legMinutes';
import { dedupeKey } from '@/lib/placeParser';
import { useTripStore } from '@/lib/stores/tripStore';
import type { ItineraryItem, Place } from '@/types';

/** One library and trip membership lookup for the whole itinerary. */
export function useStopHearts(userId: string, tripId: string) {
  const { library, setLibrary, ids, setIds, loading, error, retry } = useSavedPlaces(userId, tripId);
  const [saving, setSaving] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const byKey = useMemo(() => {
    const index = new Map<string, Place>();
    for (const place of library) {
      index.set('id:' + place.id, place);
      index.set(dedupeKey(place), place);
    }
    return index;
  }, [library]);

  return function renderHeart(item: ItineraryItem) {
    if (!item.location?.trim() && !item.placeId && !located(item)) return null;
    // Only place fields belong in the private library. Never copy itinerary notes or cost.
    const payload = {
      name: item.title.trim() || item.location?.trim() || '',
      address: item.location?.trim() || undefined,
      googlePlaceId: item.placeId || undefined,
      lat: item.lat, lng: item.lng, category: item.category,
    };
    const match = (item.placeId ? byKey.get('id:' + item.placeId) : undefined) ?? byKey.get(dedupeKey(payload));
    const saved = match && ids.has(match.id);
    const label = error ? 'Retry loading saved places' : saved
      ? `View ${item.title} in saved places`
      : `Save ${item.title} to my trip places`;

    async function save() {
      if (saving) return;
      if (error) return retry();
      if (saved) return useTripStore.getState().setActiveTab('saved');
      setSaving(item.id);
      setFailed(undefined);
      try {
        let place = match;
        if (!place) {
          // importBatch also recovers a duplicate inserted on another device.
          const { data } = await placesApi.importBatch([payload]);
          place = data.created[0] ?? data.existing[0];
          if (!place) throw new Error('Place could not be saved.');
          const added = place;
          setLibrary(previous => [added, ...previous.filter(entry => entry.id !== added.id)]);
        }
        const id = place.id;
        await placeListsApi.addToTrip(userId, tripId, id);
        setIds(previous => new Set(previous).add(id));
      } catch {
        setFailed(item.id);
      } finally {
        setSaving(undefined);
      }
    }

    return (
      <>
        <button type="button" aria-label={label} title={label} onClick={() => void save()}
          disabled={loading || !!saving} aria-busy={loading || saving === item.id}
          className="absolute right-1 top-1 grid size-11 place-items-center rounded-xl text-[var(--accent-text)] hover:bg-[var(--accent-soft)] disabled:opacity-50">
          <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'}
            stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 21 3.7 12.5a5.7 5.7 0 0 1 8.3-7.8 5.7 5.7 0 0 1 8.3 7.8Z" />
          </svg>
        </button>
        {failed === item.id && (
          <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
            Could not add to saved places. Tap the heart to retry.
          </p>
        )}
      </>
    );
  };
}
