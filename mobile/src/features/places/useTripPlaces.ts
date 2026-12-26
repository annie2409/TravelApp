import { matchesPlace } from '@/lib/placeGroups';
import { useEffect, useState } from 'react';
import { placeListsApi, tripListId } from '@/lib/api/placeLists';
import { placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';

export function useTripPlaces(userId: string, tripId: string) {
  const [library, setLibrary] = useState<Place[]>([]);
  const [ids, setIds] = useState(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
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

  const query = search.trim().toLowerCase();
  const places = library.filter((place) => importing
    ? matchesPlace(place, query)
    : ids.has(place.id)
  );

  return { places, ids, loading, error, retry, busy, toggle, importing, setImporting, search, setSearch };
}
