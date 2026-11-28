import { useCallback, useEffect, useState } from 'react';

import { itineraryApi } from '@/lib/api/itinerary';
import { placesApi } from '@/lib/api/places';
import { getApiErrorMessage } from '@/lib/api/result';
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
};

/** Load itinerary pins for a trip, enriching missing coords from places. */
export function useTripMapItems(tripId: string): UseTripMapItemsResult {
  const [items, setItems] = useState<MapPinCandidate[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await itineraryApi.list(tripId);
      const base = candidatesFromItinerary(res.data);
      const enriched = await enrichCandidatesWithPlaces(base, async (placeId) => {
        const placeRes = await placesApi.get(placeId);
        return placeRes.data;
      });
      setItems(enriched);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load map locations'));
      setItems(null);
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
    reload: () => {
      setLoading(true);
      void load();
    },
  };
}
