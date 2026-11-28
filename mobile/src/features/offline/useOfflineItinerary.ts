import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

import { getApiErrorMessage } from '@/lib/api/result';
import { itineraryApi } from '@/lib/api/itinerary';
import {
  readActiveTripCacheForTrip,
  type CacheSource,
} from '@/lib/cache';
import type { ItineraryItem } from '@/types/itinerary';

type UseOfflineItineraryResult = {
  items: ItineraryItem[];
  setItems: Dispatch<SetStateAction<ItineraryItem[]>>;
  loading: boolean;
  error: string;
  source: CacheSource | null;
  readOnly: boolean;
  reload: () => Promise<void>;
};

/** Network-first itinerary with active-trip cache fallback (read-only when offline). */
export function useOfflineItinerary(tripId: string): UseOfflineItineraryResult {
  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [source, setSource] = useState<CacheSource | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await itineraryApi.list(tripId);
      setItems(res.data);
      setSource('network');
      setError('');
    } catch (err) {
      const cached = await readActiveTripCacheForTrip(tripId);
      if (cached) {
        setItems(cached.itinerary);
        setSource('cache');
        setError('');
      } else {
        setItems([]);
        setSource(null);
        setError(getApiErrorMessage(err, 'Failed to load itinerary'));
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
    setItems,
    loading,
    error,
    source,
    readOnly: source === 'cache',
    reload: async () => {
      setLoading(true);
      await load();
    },
  };
}
