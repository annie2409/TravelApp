'use client';

import { groupPlaces, categoryOf } from '@/lib/placeGroups';
import { groupLayout, PlaceGroup } from './PlaceGroup';
import type { Place } from '@/types';
import AddPlaceModal from './AddPlaceModal';
import { useTripPlaces } from './useTripPlaces';

type Props = {
  userId: string;
  tripId: string;
  onPlan?: (place: Place) => void;
};

export function TripPlaces({ userId, tripId, onPlan }: Props) {
  const { mapsOpen, setMapsOpen, saveImported, places, ids, importing, setImporting, loading, busy, error, retry, search, setSearch, toggle } =
    useTripPlaces(userId, tripId);

  const sections = groupPlaces(places);
  if (loading) return <p role="status">Loading saved places…</p>;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">{importing ? 'My Saved Places' : 'Saved for this trip'}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {importing ? 'Choose places to consider for this trip.' : 'Only you can see this list. Choose Plan to review a stop before sharing it on the itinerary.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {!importing && (
            <button className="btn-primary min-h-11" disabled={!!busy || !!error} onClick={() => setMapsOpen(true)}>
              Import from Google Maps
            </button>
          )}
          <button
            className="btn-secondary min-h-11"
            disabled={!!busy}
            onClick={() => { setSearch(''); setImporting(!importing); }}
          >
            {importing ? 'Done' : 'Import from My Saved Places'}
          </button>
        </div>
      </div>
      {mapsOpen && (
        <AddPlaceModal
          tripImport
          onClose={() => setMapsOpen(false)}
          onCreated={place => saveImported([place])}
          onImported={saveImported}
        />
      )}
      {importing && (
        <input
          type="search"
          aria-label="Search My Saved Places"
          className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
          placeholder="Search by name, address or category"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {error ? (
        <p role="alert">{error} <button onClick={retry} className="btn-secondary">Retry</button></p>
      ) : places.length === 0 ? (
        <p className="text-[var(--text-muted)]">
          {importing ? (search ? 'No matching places.' : 'Save a place in your library first.') : 'No places saved for this trip yet.'}
        </p>
      ) : (
        <div className={groupLayout(sections.length)}>
          {sections.map(({ group, title, data }) => (
            <section key={title} className="min-w-0 space-y-3">
              {group && <PlaceGroup group={group} count={data.length} />}
              <ul className={sections.length === 1 ? 'grid gap-3 md:grid-cols-2 xl:grid-cols-3' : 'grid gap-3'}>
                {data.map((place) => {
                  const saved = ids.has(place.id);
                  return (
                    <li key={place.id} className="card flex min-w-0 flex-col justify-between gap-3 p-4">
                      <div className="min-w-0 break-words">
                        <h4 className="font-semibold">{place.name}</h4>
                        <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">{categoryOf(place)}</p>
                        {place.address && <p className="mt-1 text-sm text-[var(--text-secondary)]">{place.address}</p>}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {!importing && onPlan && (
                          <button className="btn-secondary min-h-11" disabled={!!busy}
                            aria-label={'Plan ' + place.name} onClick={() => onPlan(place)}>
                            + Plan
                          </button>
                        )}
                        <button
                          className={saved ? 'btn-ghost min-h-11' : 'btn-secondary min-h-11'}
                          aria-label={saved ? 'Remove ' + place.name + ' from trip' : 'Add ' + place.name + ' to trip'}
                          disabled={!!busy}
                          onClick={() => void toggle(place.id)}
                        >
                          {busy === place.id ? 'Saving…' : saved ? (importing ? 'Added' : 'Remove') : 'Add'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
