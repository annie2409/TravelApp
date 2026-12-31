import { useCallback, useEffect, useState } from 'react';

import { DeviceEventEmitter } from 'react-native';
import { TRIP_SETTINGS_CHANGED } from '@/lib/realtime/tripRealtime';
import { getApiErrorMessage } from '@/lib/api/result';
import {
  readActiveTripCacheForTrip,
  type ActiveTripSnapshot,
  type CacheSource,
} from '@/lib/cache';
import { syncActiveTrip } from '@/features/offline/syncActiveTrip';
import type { Trip } from '@/types/trip';

type UseActiveTripOfflineResult = {
  trip: Trip | null;
  snapshot: ActiveTripSnapshot | null;
  loading: boolean;
  error: string;
  source: CacheSource | null;
  refresh: () => void;
  updateTransport: (mode: NonNullable<Trip['defaultTransportMode']>) => void;
};

/**
 * Network-first trip load with durable cache fallback (PRD F9.1).
 * Successful fetches become the single active-trip offline snapshot.
 */
export function useActiveTripOffline(tripId: string): UseActiveTripOfflineResult {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [snapshot, setSnapshot] = useState<ActiveTripSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [source, setSource] = useState<CacheSource | null>(null);

  const load = useCallback(async () => {
    try {
      const fresh = await syncActiveTrip(tripId);
      setTrip(fresh.trip);
      setSnapshot(fresh);
      setSource('network');
      setError('');
    } catch (err) {
      const cached = await readActiveTripCacheForTrip(tripId);
      if (cached) {
        setTrip(cached.trip);
        setSnapshot(cached);
        setSource('cache');
        setError('');
      } else {
        setTrip(null);
        setSnapshot(null);
        setSource(null);
        setError(getApiErrorMessage(err, 'Failed to load trip'));
      }
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(TRIP_SETTINGS_CHANGED, (id: string) => {
      if (id === tripId) void load();
    });
    return () => subscription.remove();
  }, [load, tripId]);

  return {
    updateTransport: mode => setTrip(current => current?.id === tripId
      ? { ...current, defaultTransportMode: mode } : current),
    trip,
    snapshot,
    loading,
    error,
    source,
    refresh: () => {
      setLoading(true);
      void load();
    },
  };
}
