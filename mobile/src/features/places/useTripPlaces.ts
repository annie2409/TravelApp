import { filterSavedPlaces } from '@/lib/placeGroups';
import { useEffect, useState } from 'react';
import { placeListsApi, tripListId } from '@/lib/api/placeLists';
import { placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';

export function useSavedPlaces(userId: string, tripId: string) {
  const [library, setLibrary] = useState<Place[]>([]);
  const [ids, setIds] = useState(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setError('');
    setLoading(true);
    Promise.all([placesApi.list(), placeListsApi.placeIds(tripListId(userId, tripId))])
      .then(([places, members]) => {
        if (!active) return;
        setLibrary(places.data);
        setIds(new Set(members.data));
      })
      .catch(() => {
        if (active) setError('Could not load your saved places.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [userId, tripId, attempt]);

  function retry() {
    setError('');
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  return { library, setLibrary, ids, setIds, loading, error, setError, retry };
}

export function useTripPlaces(userId: string, tripId: string) {
  const { library, setLibrary, ids, setIds, loading, error, setError, retry } = useSavedPlaces(userId, tripId);
  const [busy, setBusy] = useState('');
  const [importing, setImporting] = useState(false);
  const [mapsOpen, setMapsOpen] = useState(false);
  const [search, setSearch] = useState('');

  async function toggle(placeId: string) {
    if (busy) return;
    setError('');
    setBusy(placeId);
    const removing = ids.has(placeId);
    try {
      if (removing) await placeListsApi.removeFromTrip(userId, tripId, placeId);
      else await placeListsApi.addToTrip(userId, tripId, placeId);
      setIds((previous) => {
        const next = new Set(previous);
        if (removing) next.delete(placeId);
        else next.add(placeId);
        return next;
      });
    } catch {
      setError('Could not update your trip places. Please try again.');
    } finally {
      setBusy('');
    }
  }

  async function saveImported(imported: Place[]) {
    if (!imported.length) return;
    const byId = new Map(imported.map(place => [place.id, place]));
    setLibrary(previous => [...byId.values(), ...previous.filter(place => !byId.has(place.id))]);
    const missing = [...byId.keys()].filter(id => !ids.has(id));
    if (!missing.length) return;
    await placeListsApi.addToTrip(userId, tripId, missing);
    setIds(previous => new Set([...previous, ...missing]));
  }

  const places = filterSavedPlaces(library, importing ? null : ids, importing ? search : '');

  return { mapsOpen, setMapsOpen, saveImported, places, ids, loading, error, retry, busy, toggle, importing, setImporting, search, setSearch };
}
