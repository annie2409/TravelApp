import { useCallback, useEffect, useState } from 'react';

import { itineraryApi } from '@/lib/api/itinerary';
import { placesApi } from '@/lib/api/places';
import { getApiErrorMessage } from '@/lib/api/result';
import { readActiveTripCacheForTrip } from '@/lib/cache';
import type { ReorderEntry } from '@/types/itinerary';
import {
  candidatesFromItinerary,
  enrichCandidatesWithPlaces,
  type MapPinCandidate,
} from '@/lib/maps';

type UseTripMapItemsResult = {
  items: MapPinCandidate[] | null;
  loading: boolean;
  error: string;
  reload: () => void;
  onReorder?: (entries: ReorderEntry[]) => void;
};

/** Load itinerary pins for a trip, enriching missing coords from places (cache-aware). */
export function useTripMapItems(tripId: string): UseTripMapItemsResult {
  const [items, setItems] = useState<MapPinCandidate[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editable, setEditable] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await itineraryApi.list(tripId);
      const base = candidatesFromItinerary(res.data);
      const enriched = await enrichCandidatesWithPlaces(base, async (placeId) => {
        const placeRes = await placesApi.get(placeId);
        return placeRes.data;
      });
      setItems(enriched);
      setEditable(true);
      setError('');
    } catch (err) {
      setEditable(false);
      const cached = await readActiveTripCacheForTrip(tripId);
      if (cached) {
        const placeById = new Map(cached.places.map((p) => [p.id, p]));
        const base = candidatesFromItinerary(cached.itinerary);
        const enriched = await enrichCandidatesWithPlaces(
          base,
          async (placeId) => placeById.get(placeId) ?? null
        );
        setItems(enriched);
        setError('');
      } else {
        setError(getApiErrorMessage(err, 'Failed to load map locations'));
        setItems(null);
      }
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  return {
    items,
    loading,
    error,
    onReorder: editable ? entries => {
      const order = new Map(entries.map(entry => [entry.id, entry.order]));
      setItems(prev => prev?.map(item => ({
        ...item, order: order.get(item.id) ?? item.order,
      })) ?? null);
    } : undefined,
    reload: () => {
      setLoading(true);
      void load();
    },
  };
}
