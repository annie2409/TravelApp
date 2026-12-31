'use client';

import { useId, useRef, useState } from 'react';
import { useSavedPlaces } from '@/components/places/useTripPlaces';
import { categoryOf, filterSavedPlaces } from '@/lib/placeGroups';
import type { Place } from '@/types';

type Props = {
  userId: string;
  tripId: string;
  onSelect: (place: Place) => void;
};

const sources = ['Saved for this trip', 'My Places'] as const;
type Source = typeof sources[number];

export default function SavedPlacePicker({ userId, tripId, onSelect }: Props) {
  const [source, setSource] = useState<Source | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();

  function close() {
    setSource(null);
    trigger.current?.focus();
  }

  return (
    <div className="mb-4 space-y-2" onKeyDown={event => {
      if (source && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }}>
      <div role="group" aria-label="Choose a saved place" className="grid grid-cols-[1.3fr_1fr] gap-2 sm:grid-cols-2">
        {sources.map(label => (
          <button
            key={label}
            type="button"
            aria-expanded={source === label}
            aria-controls={source === label ? panelId : undefined}
            className={`min-h-11 px-2 text-xs sm:text-sm ${source === label ? 'btn-primary' : 'btn-soft'}`}
            onClick={event => {
              trigger.current = event.currentTarget;
              setSource(source === label ? null : label);
            }}
          >
            <svg aria-hidden="true" width="16" height="16" className="shrink-0" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {label === 'Saved for this trip'
                ? <path d="M6 3h12v18l-6-4-6 4V3Z" />
                : <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>}
            </svg>
            {label}
          </button>
        ))}
      </div>
      {source && (
        <div id={panelId}>
          <PlaceResults
            key={JSON.stringify([userId, tripId])}
            userId={userId}
            tripId={tripId}
            source={source}
            onSelect={place => { close(); onSelect(place); }}
          />
        </div>
      )}
    </div>
  );
}

function PlaceResults({ userId, tripId, source, onSelect }: Props & { source: Source }) {
  const { library, ids, loading, error, retry } = useSavedPlaces(userId, tripId);
  const [search, setSearch] = useState('');
  const tripOnly = source === 'Saved for this trip';
  const results = filterSavedPlaces(library, tripOnly ? ids : null, search);

  if (loading) return <p role="status" className="py-2 text-sm">Loading saved places…</p>;
  if (error) return (
    <div role="alert" className="flex items-center justify-between gap-2 text-sm">
      {error}
      <button type="button" className="btn-secondary min-h-11" onClick={retry}>Retry</button>
    </div>
  );

  return (
    <div className="space-y-2">
      <input autoFocus type="search" aria-label="Search saved places" placeholder="Search by name, address or category"
        className="input" value={search} onChange={event => setSearch(event.target.value)} />
      {results.length === 0 ? (
        <p role="status" className="py-2 text-sm text-[var(--text-secondary)]">
          {search.trim() ? 'No matching places.' : tripOnly ? 'No places saved for this trip yet.' : 'No places in My Places yet.'}
        </p>
      ) : (
        <ul aria-label={source} key={source} className="max-h-56 divide-y divide-[var(--border-subtle)] overflow-y-auto overscroll-contain rounded-xl border border-[var(--border)]">
          {results.map(place => (
            <li key={place.id}>
              <button type="button" className="block w-full px-3 py-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-[var(--surface-subtle)] focus-visible:-outline-offset-2"
                onClick={() => onSelect(place)}>
                <span className="block font-semibold">{place.name}</span>
                <span className="block text-xs text-[var(--text-secondary)]">
                  {[categoryOf(place), place.address].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
