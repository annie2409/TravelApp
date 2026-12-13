'use client';

import { useMemo, useState } from 'react';
import {
  filterIanaTimeZones,
  formatTimeZoneBadge,
  getTimeZoneSourceLabel,
  isValidIanaTimeZone,
  normalizeIanaTimeZone,
  type TimeZoneSource,
} from '@/lib/activityTimeZone';

interface ActivityTimeZoneControlProps {
  timeZone: string;
  source: TimeZoneSource;
  referenceDate?: string;
  autoTimeZonePreview?: string;
  onSelectManual: (nextTimeZone: string) => void;
  onResetToAuto: () => void;
}

export default function ActivityTimeZoneControl({
  timeZone,
  source,
  referenceDate,
  autoTimeZonePreview,
  onSelectManual,
  onResetToAuto,
}: ActivityTimeZoneControlProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const options = useMemo(
    () => filterIanaTimeZones(query, timeZone, 50),
    [query, timeZone]
  );

  const customTyped = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || !isValidIanaTimeZone(trimmed)) return null;
    const normalized = normalizeIanaTimeZone(trimmed);
    if (!normalized || options.includes(normalized)) return null;
    return normalized;
  }, [options, query]);

  const badgeText = formatTimeZoneBadge(timeZone, referenceDate);
  const sourceLabel = getTimeZoneSourceLabel(source);

  const sourceClasses =
    source === 'manual'
      ? 'bg-[var(--warm-soft)] text-[var(--warm-soft-fg)] border-[var(--warm-soft-border)]'
      : source === 'location'
        ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--accent-soft-border)]'
        : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]';

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Timezone
            </span>
            <span
              data-testid="activity-timezone-source"
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sourceClasses}`}
            >
              {sourceLabel}
            </span>
          </div>
          <p
            data-testid="active-activity-timezone"
            className="text-xs font-semibold text-[var(--text-primary)] truncate mt-0.5"
          >
            {badgeText}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {source === 'manual' && (
            <button
              type="button"
              onClick={() => {
                onResetToAuto();
                setOpen(false);
                setQuery('');
              }}
              aria-label="Reset timezone to automatic"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors"
            >
              Reset to auto
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen((prev) => !prev);
              setQuery('');
            }}
            aria-expanded={open}
            aria-label={open ? 'Close timezone selector' : 'Change activity timezone'}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
          >
            {open ? 'Close' : 'Change'}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[var(--border-subtle)] pt-2 space-y-2">
          <input
            type="text"
            className="input text-xs py-1.5"
            placeholder="Search city or IANA timezone (e.g. Asia/Tokyo, Europe/London)..."
            aria-label="Search IANA timezone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          {autoTimeZonePreview && source === 'manual' && (
            <button
              type="button"
              onClick={() => {
                onResetToAuto();
                setOpen(false);
                setQuery('');
              }}
              className="w-full text-left rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-soft-fg)] hover:bg-[var(--accent-soft-hover)] transition-colors"
            >
              Use automatic timezone ({formatTimeZoneBadge(autoTimeZonePreview, referenceDate)})
            </button>
          )}

          <div
            role="listbox"
            aria-label="IANA timezones"
            className="max-h-44 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] divide-y divide-[var(--border-subtle)]"
          >
            {customTyped && (
              <button
                type="button"
                role="option"
                aria-selected={customTyped === timeZone}
                onClick={() => {
                  onSelectManual(customTyped);
                  setOpen(false);
                  setQuery('');
                }}
                className="w-full text-left px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)] transition-colors"
              >
                {formatTimeZoneBadge(customTyped, referenceDate)}
              </button>
            )}
            {options.map((tz) => {
              const selected = tz === timeZone;
              return (
                <button
                  key={tz}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelectManual(tz);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-soft-fg)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--input-bg)]'
                  }`}
                >
                  {formatTimeZoneBadge(tz, referenceDate)}
                </button>
              );
            })}
            {options.length === 0 && !customTyped && (
              <p className="px-3 py-2 text-xs text-[var(--text-muted)]">
                No matching IANA timezone found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
