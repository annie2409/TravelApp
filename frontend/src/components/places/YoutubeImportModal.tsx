'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import {
  extractYoutube,
  getApiErrorMessage,
  itineraryApi,
  placeListsApi,
  placeNotesApi,
  placesApi,
  tripsApi,
} from '@/lib/api';
import type { Place, PlaceList, Trip } from '@/types';
import type { YoutubeCandidate, YoutubeExtractResult } from '@/lib/youtube';

type Step = 'paste' | 'review' | 'destination' | 'done';
type DestMode = 'lists' | 'existing_trip' | 'new_trip';

type ReviewRow = YoutubeCandidate & {
  selected: boolean;
  editedName: string;
  editedNotes: string;
};

interface Props {
  onClose: () => void;
  onImported: (places: Place[]) => void;
}

export default function YoutubeImportModal({ onClose, onImported }: Props) {
  const [step, setStep] = useState<Step>('paste');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [extract, setExtract] = useState<YoutubeExtractResult | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [lists, setLists] = useState<PlaceList[]>([]);
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);
  const [newListName, setNewListName] = useState('');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState('');
  const [destMode, setDestMode] = useState<DestMode>('lists');
  const [newTripName, setNewTripName] = useState('');
  const [savedCount, setSavedCount] = useState(0);
  const [createdTripId, setCreatedTripId] = useState<string | null>(null);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected && r.editedName.trim()), [rows]);

  useEffect(() => {
    void (async () => {
      try {
        const [listRes, tripRes] = await Promise.all([placeListsApi.list(), tripsApi.list()]);
        setLists(listRes.data);
        const want = listRes.data.find((l) => l.name === 'Want to go');
        setSelectedListIds(want ? [want.id] : listRes.data[0] ? [listRes.data[0].id] : []);
        setTrips(tripRes.data);
        if (tripRes.data[0]) setTripId(tripRes.data[0].id);
      } catch {
        /* lists load lazily on destination step */
      }
    })();
  }, []);

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = (await extractYoutube(url.trim())) as YoutubeExtractResult;
      setExtract(data);
      setRows(
        data.candidates.map((c) => ({
          ...c,
          selected: c.confidence >= 0.65,
          editedName: c.name,
          editedNotes: c.notes ?? '',
        }))
      );
      setNewTripName(data.title.slice(0, 60));
      setStep('review');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not extract locations.'));
    } finally {
      setLoading(false);
    }
  };

  const toggleList = (id: string) => {
    setSelectedListIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const createListInline = async () => {
    const name = newListName.trim();
    if (!name) return;
    setLoading(true);
    setError('');
    try {
      const res = await placeListsApi.create(name);
      setLists((prev) => [...prev, { ...res.data, _count: { items: 0 } }].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedListIds((prev) => [...prev, res.data.id]);
      setNewListName('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not create list.'));
    } finally {
      setLoading(false);
    }
  };

  const persistSelectedPlaces = async (): Promise<Array<Place & { importNotes?: string }>> => {
    const saved: Array<Place & { importNotes?: string }> = [];
    for (const row of selectedRows) {
      const res = await placesApi.create({
        name: row.editedName.trim(),
        category: 'Attraction',
        tags: ['youtube'],
        importSourceUrl: extract?.canonicalUrl,
      });
      const noteBody = row.editedNotes.trim();
      if (noteBody) {
        await placeNotesApi.create(res.data.id, {
          body: noteBody,
          sourceUrl: extract?.canonicalUrl,
        });
      }
      saved.push({ ...res.data, importNotes: noteBody || undefined });
    }
    return saved;
  };

  const handleSave = async () => {
    if (!selectedRows.length) {
      setError('Select at least one location.');
      return;
    }
    if (destMode === 'lists' && !selectedListIds.length) {
      setError('Pick at least one list.');
      return;
    }
    if (destMode === 'existing_trip' && !tripId) {
      setError('Pick a trip.');
      return;
    }
    if (destMode === 'new_trip' && !newTripName.trim()) {
      setError('Trip name is required.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const saved = await persistSelectedPlaces();

      if (destMode === 'lists') {
        for (const listId of selectedListIds) {
          await placeListsApi.addPlaces(
            listId,
            saved.map((p) => p.id)
          );
        }
      } else {
        let targetTripId = tripId;
        if (destMode === 'new_trip') {
          const trip = await tripsApi.create({
            name: newTripName.trim(),
            description: extract ? `Imported from YouTube: ${extract.title}` : undefined,
          });
          targetTripId = trip.data.id;
          setCreatedTripId(targetTripId);
        }
        let order = 0;
        for (const place of saved) {
          const youtubeRef = extract ? `From YouTube: ${extract.canonicalUrl}` : '';
          const itemNotes = [place.importNotes, youtubeRef].filter(Boolean).join('\n\n') || undefined;
          await itineraryApi.create({
            tripId: targetTripId,
            title: place.name,
            location: place.address || place.name,
            lat: place.lat ?? undefined,
            lng: place.lng ?? undefined,
            placeId: place.googlePlaceId || undefined,
            dayIndex: 0,
            order: order++,
            notes: itemNotes,
            category: place.category || 'Attraction',
            status: 'Planned',
          });
        }
        // Also drop onto Want to go for reuse.
        const want = lists.find((l) => l.name === 'Want to go');
        if (want) {
          await placeListsApi.addPlaces(
            want.id,
            saved.map((p) => p.id)
          );
        }
      }

      setSavedCount(saved.length);
      onImported(saved);
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save places.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Import from YouTube" onClose={onClose} width="max-w-xl">
      {step === 'paste' && (
        <form onSubmit={handleExtract} className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">
            Paste a watch, youtu.be, or Shorts URL. We extract likely places and short visit notes from the title and description for you to confirm.
          </p>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=… or /shorts/…"
            className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)]"
            required
          />
          {error && <p className="text-sm font-medium text-[var(--status-danger-fg)]">{error}</p>}
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Extracting…' : 'Extract locations'}
          </button>
        </form>
      )}

      {step === 'review' && extract && (
        <div className="space-y-4">
          <div>
            <p className="font-medium text-[var(--text-primary)] text-sm">{extract.title}</p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              via {extract.source === 'youtube_data_api' ? 'YouTube Data API' : 'oEmbed fallback'}
              {' · '}
              {extract.extractMode === 'gemini'
                ? `Gemini notes (${extract.geminiModel ?? 'flash-lite'})`
                : 'heuristic notes'}
              {extract.channelTitle ? ` · ${extract.channelTitle}` : ''}
            </p>
          </div>
          {rows.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No place candidates found. Go back and try a video with places in the title or description, or add places manually.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto space-y-2 border border-[var(--border)] rounded-lg p-2">
              {rows.map((row, idx) => (
                <li key={`${row.name}-${idx}`} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-2"
                    checked={row.selected}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, selected: checked } : r))
                      );
                    }}
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <input
                      value={row.editedName}
                      onChange={(e) => {
                        const value = e.target.value;
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, editedName: value } : r))
                        );
                      }}
                      aria-label="Place name"
                      className="w-full px-2 py-1 bg-[var(--bg-primary)] border border-[var(--border)] rounded text-[var(--text-primary)]"
                    />
                    <textarea
                      value={row.editedNotes}
                      onChange={(e) => {
                        const value = e.target.value;
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, editedNotes: value } : r))
                        );
                      }}
                      rows={2}
                      placeholder="Why visit / must-see note (optional)"
                      aria-label="Place notes"
                      className="w-full px-2 py-1 bg-[var(--bg-primary)] border border-[var(--border)] rounded text-[var(--text-primary)] text-xs resize-y"
                    />
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {Math.round(row.confidence * 100)}% · {row.source}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="text-sm font-medium text-[var(--status-danger-fg)]">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setStep('paste')}>
              Back
            </button>
            <button
              type="button"
              className="btn-primary flex-1"
              disabled={!selectedRows.length}
              onClick={() => setStep('destination')}
            >
              Continue ({selectedRows.length})
            </button>
          </div>
        </div>
      )}

      {step === 'destination' && (
        <div className="space-y-4">
          <div className="flex gap-1 bg-[var(--bg-primary)] rounded-lg p-1">
            {(
              [
                ['lists', 'Save to lists'],
                ['existing_trip', 'Existing trip'],
                ['new_trip', 'New trip'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDestMode(mode)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                  destMode === mode
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {destMode === 'lists' && (
            <div className="space-y-3">
              <ul className="space-y-2 max-h-40 overflow-y-auto">
                {lists.map((list) => (
                  <li key={list.id}>
                    <label className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={selectedListIds.includes(list.id)}
                        onChange={() => toggleList(list.id)}
                      />
                      {list.name}
                      <span className="text-[var(--text-muted)] text-xs">
                        ({list._count?.items ?? 0})
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="New list name"
                  className="flex-1 px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <button type="button" className="btn-secondary" onClick={() => void createListInline()} disabled={loading}>
                  Add
                </button>
              </div>
            </div>
          )}

          {destMode === 'existing_trip' && (
            <select
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)]"
            >
              {trips.length === 0 && <option value="">No trips yet</option>}
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          {destMode === 'new_trip' && (
            <input
              value={newTripName}
              onChange={(e) => setNewTripName(e.target.value)}
              placeholder="Trip name"
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          )}

          {error && <p className="text-sm font-medium text-[var(--status-danger-fg)]">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setStep('review')}>
              Back
            </button>
            <button type="button" className="btn-primary flex-1" onClick={() => void handleSave()} disabled={loading}>
              {loading ? 'Saving…' : `Save ${selectedRows.length} place${selectedRows.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-4 text-sm text-[var(--text-secondary)]">
          <p>
            Saved {savedCount} place{savedCount === 1 ? '' : 's'}
            {destMode === 'lists' ? ' to your list(s).' : ' and added them to the itinerary.'}
          </p>
          {createdTripId && (
            <a href={`/trip/${createdTripId}`} className="text-[var(--accent-text)] font-semibold underline">
              Open new trip
            </a>
          )}
          <button type="button" className="btn-primary w-full" onClick={onClose}>
            Done
          </button>
        </div>
      )}
    </Modal>
  );
}
