'use client';

import { useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import {
  fetchMapsListImport,
  getApiErrorMessage,
  placesApi,
} from '@/lib/api';
import {
  candidateToPlacePayload,
  classifyMapsListUrl,
  parseMapsImportText,
  type MapsImportCandidate,
} from '@/lib/mapsImport';
import type { Place } from '@/types';

type Tab = 'file' | 'url';
type Step = 'input' | 'review' | 'done';

type ReviewRow = MapsImportCandidate & { selected: boolean; editedName: string };

interface Props {
  onClose: () => void;
  onImported: (places: Place[]) => void;
}

export default function MapsImportModal({ onClose, onImported }: Props) {
  const [tab, setTab] = useState<Tab>('file');
  const [step, setStep] = useState<Step>('input');
  const [paste, setPaste] = useState('');
  const [listUrl, setListUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [sourceLabel, setSourceLabel] = useState('');
  const [createdCount, setCreatedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.editedName.trim()),
    [rows]
  );

  const applyParsed = (
    candidates: MapsImportCandidate[],
    nextWarnings: string[],
    label: string
  ) => {
    if (candidates.length === 0) {
      throw new Error('No places found in that import.');
    }
    setWarnings(nextWarnings);
    setSourceLabel(label);
    setRows(
      candidates.map((c) => ({
        ...c,
        selected: true,
        editedName: c.name,
      }))
    );
    setStep('review');
  };

  const handleFile = async (file: File) => {
    setLoading(true);
    setError('');
    try {
      const text = await file.text();
      setFileName(file.name);
      const parsed = parseMapsImportText(text, file.name);
      applyParsed(parsed.candidates, parsed.warnings, `${parsed.source}: ${file.name}`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not read that file.'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasteParse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paste.trim()) return;
    setLoading(true);
    setError('');
    try {
      const parsed = parseMapsImportText(paste, fileName || undefined);
      applyParsed(parsed.candidates, parsed.warnings, parsed.source);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not parse that content.'));
    } finally {
      setLoading(false);
    }
  };

  const handleListUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listUrl.trim()) return;
    setLoading(true);
    setError('');
    try {
      const kind = classifyMapsListUrl(listUrl.trim());
      if (kind.kind === 'unknown') {
        throw new Error(
          'Paste a My Maps link (with mid=), or upload Takeout JSON / KML instead.'
        );
      }
      if (kind.kind === 'maps-list' || kind.kind === 'short') {
        throw new Error(
          'Saved list share links cannot be fetched automatically. Use Google Takeout Saved Places.json or export KML from My Maps.'
        );
      }
      const data = await fetchMapsListImport(listUrl.trim());
      const candidates = Array.isArray(data.candidates)
        ? (data.candidates as MapsImportCandidate[])
        : [];
      applyParsed(
        candidates,
        Array.isArray(data.warnings) ? data.warnings : [],
        'My Maps KML'
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not import that URL.'));
    } finally {
      setLoading(false);
    }
  };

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
    <Modal title="Import Google Maps" onClose={onClose} width="max-w-2xl">
      {step === 'input' && (
        <>
          <p className="text-sm text-[var(--text-muted)] mb-4">
            Import Takeout <code className="text-xs">Saved Places.json</code>, KML/CSV exports,
            or a public My Maps link into your place library.
          </p>
          <div className="segmented flex w-full mb-4">
            {(['file', 'url'] as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`segmented-item flex-1 py-1.5 text-sm ${
                  tab === t ? 'segmented-item-active' : ''
                }`}
              >
                {t === 'file' ? 'File / paste' : 'My Maps URL'}
              </button>
            ))}
          </div>

          {error && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2 mb-3">
              {error}
            </div>
          )}

          {tab === 'file' ? (
            <form onSubmit={handlePasteParse} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Upload Takeout JSON, KML, or CSV
                </label>
                <input
                  type="file"
                  accept=".json,.kml,.csv,.xml,application/json,application/vnd.google-earth.kml+xml,text/csv,text/xml"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                  className="block w-full text-sm text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--accent-soft-border)] file:bg-[var(--accent-soft)] file:text-[var(--accent-soft-fg)] file:font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Or paste JSON / KML / CSV / place URLs
                </label>
                <textarea
                  value={paste}
                  onChange={(e) => setPaste(e.target.value)}
                  rows={8}
                  placeholder='{"type":"FeatureCollection","features":[…]}'
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500 font-mono resize-y"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={onClose} className="btn-ghost">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !paste.trim()}
                  className="btn-primary disabled:opacity-50"
                >
                  {loading ? 'Parsing…' : 'Parse'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleListUrl} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  My Maps share / viewer URL
                </label>
                <input
                  type="url"
                  value={listUrl}
                  onChange={(e) => setListUrl(e.target.value)}
                  placeholder="https://www.google.com/maps/d/viewer?mid=…"
                  className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500"
                />
                <p className="text-xs text-[var(--text-muted)] mt-2">
                  Saved list share links need Takeout or a KML export — Google does not offer a
                  public list API.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={onClose} className="btn-ghost">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !listUrl.trim()}
                  className="btn-primary disabled:opacity-50"
                >
                  {loading ? 'Fetching…' : 'Fetch places'}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {step === 'review' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-[var(--text-primary)]">
                {selectedRows.length} of {rows.length} selected
                {sourceLabel ? (
                  <span className="text-[var(--text-muted)]"> · {sourceLabel}</span>
                ) : null}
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
              onClick={() => {
                setStep('input');
                setError('');
              }}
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
    </Modal>
  );
}
