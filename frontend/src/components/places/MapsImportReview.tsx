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
  onImported: (places: Place[]) => void;
};

export function MapsImportReview({
  candidates, warnings, loading, setLoading, onBack, onClose, onImported,
}: Props) {
  const [step, setStep] = useState<'review' | 'done'>('review');
  const [rows, setRows] = useState(() =>
    candidates.map((candidate) => ({ ...candidate, selected: true, editedName: candidate.name }))
  );
  const [error, setError] = useState('');
  const [createdCount, setCreatedCount] = useState(0);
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
      const payloads = selectedRows.map((r) =>
        candidateToPlacePayload({ ...r, name: r.editedName.trim() })
      );
      const res = await placesApi.importBatch(payloads);
      setCreatedCount(res.data.created.length);
      setSkippedCount(res.data.skipped);
      setFailedCount(res.data.failed.length);
      onImported(res.data.created);
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Import failed.'));
    } finally {
      setLoading(false);
    }
  };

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
            Imported <strong>{createdCount}</strong>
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
