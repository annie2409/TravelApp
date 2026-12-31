'use client';
import { Fragment, useMemo, useState } from 'react';
import { addDays, format } from 'date-fns';
import { SharedTripItem } from '@/types';
import { TransportIcon } from '@/components/itinerary/TransportIcon';
import { formatMinutes, stayMinutes } from '@/lib/dayOverview';
import { resolveTransportMode, transferMinutes } from '@/lib/services/dayRoutePlanner';
import { legMinutes, scheduledGap } from '@/lib/legMinutes';
import {
  CATEGORY_BADGE_CLASSES,
  getCategoryBadgeClasses,
  getStatusBadgeClasses,
} from '@/lib/designTokens';

interface Props {
  items: SharedTripItem[];
  startDate?: string | null;
  endDate?: string | null;
  onSelectMapStop?: (item: SharedTripItem) => void;
}

function getMapsUrl(item: SharedTripItem): string {
  const queryText =
    item.location ||
    (item.lat != null && item.lng != null ? `${item.lat},${item.lng}` : item.title);
  if (item.placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      queryText
    )}&query_place_id=${encodeURIComponent(item.placeId)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`;
}

function SharedLeg({ from, to }: { from: SharedTripItem; to: SharedTripItem }) {
  const mode = resolveTransportMode(from.transportMode);
  const entered = transferMinutes(from, to);
  const label = (entered != null && from.travelKind) || mode;
  const minutes = legMinutes(from, to, mode);
  const gap = minutes == null ? scheduledGap(from, to) : null;
  const duration = entered != null ? `${entered} min` : minutes != null ? `≈ ${minutes} min` :
    gap != null && gap > 0 ? `${gap} min gap` : 'Time unavailable';
  return (
    <div className="ml-6 flex min-h-10 items-center gap-2 border-l-2 border-dashed border-[var(--border)] pl-4 text-sm text-[var(--accent-text)]">
      <TransportIcon mode={label} />
      <span className="font-semibold">{label}</span>
      <span className="text-[var(--text-secondary)]">· {duration}</span>
    </div>
  );
}

export default function SharedItineraryTimeline({
  items,
  startDate,
  endDate,
  onSelectMapStop,
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [collapsedDays, setCollapsedDays] = useState<Record<number, boolean>>({});

  const parsedStart = useMemo(() => {
    if (!startDate) return null;
    const datePart = startDate.split('T')[0];
    const parsed = new Date(`${datePart}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [startDate]);

  const dayCount = useMemo(() => {
    const maxItemDay = items.reduce((max, item) => Math.max(max, item.dayIndex), 0);
    if (parsedStart && endDate) {
      const endPart = endDate.split('T')[0];
      const parsedEnd = new Date(`${endPart}T00:00:00`);
      if (!Number.isNaN(parsedEnd.getTime())) {
        const spanDays =
          Math.round((parsedEnd.getTime() - parsedStart.getTime()) / (24 * 60 * 60 * 1000)) + 1;
        if (spanDays > 0 && spanDays <= 30) {
          return Math.max(spanDays, maxItemDay + 1);
        }
      }
    }
    return Math.max(items.length > 0 ? maxItemDay + 1 : 1, 1);
  }, [items, parsedStart, endDate]);

  const visible = (item: SharedTripItem) =>
    selectedCategory === 'All' || (item.category || 'Attraction') === selectedCategory;

  const daysGrouped = useMemo(() => {
    const grouped: Record<number, SharedTripItem[]> = {};
    for (let d = 0; d < dayCount; d += 1) {
      grouped[d] = [];
    }
    for (const item of items) {
      const idx = Math.max(0, item.dayIndex);
      if (!grouped[idx]) grouped[idx] = [];
      grouped[idx].push(item);
    }
    for (const day of Object.values(grouped)) {
      day.sort((a, b) => a.order - b.order || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    }
    return grouped;
  }, [items, dayCount]);

  if (items.length === 0) {
    return (
      <div className="card p-10 text-center space-y-2">
        <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Itinerary in progress
        </p>
        <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
          The organizers haven&apos;t added scheduled activities yet. Request edit access if you&apos;d
          like to help build the plan!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Category filter chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs">
        <span className="text-xs font-bold text-[var(--text-secondary)] mr-1 shrink-0">
          Filter:
        </span>
        {['All', ...Object.keys(CATEGORY_BADGE_CLASSES)].map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            aria-pressed={selectedCategory === category}
            className={`chip shrink-0 ${selectedCategory === category ? 'chip-active' : ''}`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Read-only daily timeline */}
      <div className="space-y-4">
        {Array.from({ length: dayCount }).map((_, dayIndex) => {
          const dayItems = daysGrouped[dayIndex] || [];
          const visibleCount = dayItems.filter(visible).length;
          const dayDate = parsedStart ? addDays(parsedStart, dayIndex) : null;
          const isCollapsed = Boolean(collapsedDays[dayIndex]);

          return (
            <div
              key={dayIndex}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() =>
                  setCollapsedDays((prev) => ({ ...prev, [dayIndex]: !prev[dayIndex] }))
                }
                className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-[var(--input-bg)] border-b border-[var(--border-subtle)] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-[var(--text-secondary)] shrink-0">
                    {isCollapsed ? '▶' : '▼'}
                  </span>
                  <span className="badge-sage">Day {dayIndex + 1}</span>
                  {dayDate && (
                    <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                      {format(dayDate, 'EEE, MMM d, yyyy')}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-[var(--text-muted)] shrink-0">
                  {visibleCount} {visibleCount === 1 ? 'stop' : 'stops'}
                </span>
              </button>

              {!isCollapsed && (
                <div className="p-4 space-y-3">
                  {visibleCount === 0 ? (
                    <p className="text-xs text-center text-[var(--text-muted)] py-3">
                      No stops scheduled for this day yet.
                    </p>
                  ) : (
                    dayItems.map((item, index) => {
                      if (!visible(item)) return null;
                      const stay = stayMinutes(item);
                      const next = dayItems[index + 1];
                      return (
                        <Fragment key={item.id}>
                          <div
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                                {item.title}
                              </h4>
                              <span className={`badge ${getCategoryBadgeClasses(item.category)}`}>
                                {item.category || 'Attraction'}
                              </span>
                              <span className={getStatusBadgeClasses(item.status)}>
                                {item.status || 'Planned'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                              {(item.startTime || item.endTime) && (
                                <div>
                                  <span className="font-semibold text-[var(--text-primary)]">Time: </span>
                                  <span>
                                    {item.startTime || 'Flexible'}
                                    {item.endTime ? ` – ${item.endTime}` : ''}
                                    {stay != null && ` · Stay ${formatMinutes(stay)}`}
                                  </span>
                                </div>
                              )}

                              {item.location && (
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    Location:
                                  </span>
                                  {item.lat != null && item.lng != null && onSelectMapStop ? (
                                    <button
                                      type="button"
                                      onClick={() => onSelectMapStop(item)}
                                      className="text-[var(--accent-text)] hover:underline font-medium truncate max-w-xs"
                                    >
                                      {item.location}
                                    </button>
                                  ) : (
                                    <span className="truncate max-w-xs">{item.location}</span>
                                  )}
                                  <a
                                    href={getMapsUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-soft-fg)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft-hover)] border border-[var(--accent-soft-border)] px-2 py-0.5 rounded-md transition-colors"
                                  >
                                    Open in Maps ↗
                                  </a>
                                </div>
                              )}
                            </div>

                            {item.notes && (
                              <p className="text-xs text-[var(--text-secondary)] italic border-l-2 border-[var(--accent-primary)] pl-2.5 bg-[var(--input-bg)] py-1 pr-2 rounded-r-md">
                                {item.notes}
                              </p>
                            )}
                          </div>
                          {next && visible(next) && <SharedLeg from={item} to={next} />}
                        </Fragment>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
