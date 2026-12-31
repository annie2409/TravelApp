'use client';

import { useMemo, useState } from 'react';
import { getApiErrorMessage, placesApi } from '@/lib/api';
import type { Place } from '@/types';
import { candidateToPlacePayload, type MapsImportCandidate } from '@/lib/mapsImport';

type Props = {
  candidates: MapsImportCandidate[];
  warnings: string[];
  loading: boolean;
  setLoading: (value: boolean) => void;
  onBack: () => void;
  onClose: () => void;
  tripImport?: boolean;
  onImported: (places: Place[]) => void | Promise<void>;
};

export function MapsImportReview({
  candidates, warnings, loading, setLoading, onBack, onClose, onImported, tripImport,
}: Props) {
  const [step, setStep] = useState<'review' | 'retry' | 'done'>('review');
  const [pending, setPending] = useState<Place[]>([]);
  const [rows, setRows] = useState(() =>
    candidates.map((candidate) => ({ ...candidate, selected: true, editedName: candidate.name }))
  );
  const [error, setError] = useState('');
  const [savedCount, setSavedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.editedName.trim()),
    [rows]
  );

  const handleImport = async () => {
    if (selectedRows.length === 0) return;
    setLoading(true);
    setError('');
    try {
      if (step === 'retry') {
        await onImported(pending);
        setStep('done');
        return;
      }
      const payloads = selectedRows.map((r) =>
        candidateToPlacePayload({ ...r, name: r.editedName.trim() })
      );
      const res = await placesApi.importBatch(payloads);
      const { created, existing, skipped, failed } = res.data;
      const places = tripImport
        ? [...new Map([...created, ...existing].map(place => [place.id, place])).values()]
        : created;
      setSavedCount(places.length);
      setSkippedCount(tripImport ? 0 : skipped);
      setFailedCount(failed.length);
      try {
        await onImported(places);
        setStep('done');
      } catch {
        setPending(places);
        setStep('retry');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Import failed.'));
    } finally {
      setLoading(false);
    }
  };

  if (step === 'retry') {
    return (
      <div className="space-y-4">
        <p role="alert">Saved in My Saved Places. Retry to add these places to this trip.</p>
        <button type="button" className="btn-primary" disabled={loading} onClick={() => void handleImport()}>
          Retry adding to trip
        </button>
      </div>
    );
  }

  return (
    <>
      {step === 'review' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-[var(--text-primary)]">
                {selectedRows.length} of {rows.length} selected
              </p>
              {warnings.length > 0 && (
                <p className="text-xs text-[var(--status-warning-fg)] mt-1">
                  {warnings.slice(0, 3).join(' · ')}
                  {warnings.length > 3 ? ` · +${warnings.length - 3} more` : ''}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={loading}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              onClick={() =>
                setRows((prev) =>
                  prev.map((r) => ({
                    ...r,
                    selected: !prev.every((x) => x.selected),
                  }))
                )
              }
            >
              Toggle all
            </button>
          </div>

          {error && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="max-h-72 overflow-y-auto border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
            {rows.map((row) => (
              <label
                key={row.id}
                className="flex items-start gap-3 px-3 py-2 hover:bg-[var(--bg-primary)] cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={loading}
                  checked={row.selected}
                  onChange={() =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, selected: !r.selected } : r
                      )
                    )
                  }
                  className="mt-2"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <input
                    type="text"
                    disabled={loading}
                    value={row.editedName}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, editedName: e.target.value } : r
                        )
                      )
                    }
                    className="w-full bg-transparent text-sm font-medium text-[var(--text-primary)] focus:outline-none"
                  />
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {[row.address, row.lat != null && row.lng != null ? `${row.lat}, ${row.lng}` : null]
                      .filter(Boolean)
                      .join(' · ') || row.sourceLabel}
                  </p>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-between gap-2 pt-1">
            <button
              type="button"
              className="btn-ghost"
              onClick={onBack}
              disabled={loading}
            >
              Back
            </button>
            <button
              type="button"
              disabled={loading || selectedRows.length === 0}
              onClick={() => void handleImport()}
              className="btn-primary disabled:opacity-50"
            >
              {loading ? 'Importing…' : `Import ${selectedRows.length}`}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)]">
            {tripImport ? `${savedCount} saved to this trip` : `Imported ${savedCount}`}
            {skippedCount > 0 ? `, skipped ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'}` : ''}
            {failedCount > 0 ? `, ${failedCount} failed` : ''}.
          </p>
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className="btn-primary">
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
