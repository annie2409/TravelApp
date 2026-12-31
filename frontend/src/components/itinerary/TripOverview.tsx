import { format, parseISO } from 'date-fns';
import { located } from '@/lib/legMinutes';
import { dayOverview, formatMinutes } from '@/lib/dayOverview';
import { getCategoryBadgeClasses } from '@/lib/designTokens';
import type { TransportModeName } from '@/lib/services/dayRoutePlanner';
import { dateForTripDay, tripDateRange } from '@/lib/tripDates';
import type { ItineraryItem, Trip } from '@/types';

type Props = {
  trip: Trip;
  days: number[];
  allDays: Record<number, ItineraryItem[]>;
  defaultMode: TransportModeName;
  onOpenDay: (day: number) => void;
  onShowDayMap?: (day: number) => void;
};

const icons: Record<string, string> = {
  Attraction: 'M3 20h18M5 17V9m7 8V9m7 8V9M2 7l10-5 10 5H2Z',
  Food: 'M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 2-4 6-4 11h4',
  Shopping: 'M4 8h16l1 13H3L4 8ZM8 11V7a4 4 0 0 1 8 0v4',
  Hotel: 'M3 5v15m0-4h18v4m0-4v-5a3 3 0 0 0-3-3h-6v8M3 12h9M6 9h2',
  Transport: 'M5 5q0-2 3-2h8q3 0 3 2v11H5V5Zm0 6h14M8 16l-3 5m11-5 3 5M7 19h10',
  Other: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
};

export function CategoryIcon({ category }: { category?: string | null }) {
  return (
    <svg width="15" height="15" aria-hidden="true" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[category || 'Attraction'] || icons.Other} />
    </svg>
  );
}

export function DayMapButton({ day, onShowDayMap }: { day: number } & Pick<Props, 'onShowDayMap'>) {
  if (!onShowDayMap) return null;
  const label = `Show day ${day + 1} on map`;
  return (
    <button type="button" title={label} aria-label={label} onClick={() => onShowDayMap(day)}
      className="btn-ghost size-11 shrink-0 self-center rounded-xl p-0 text-[var(--accent-text)]">
      <svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15" />
      </svg>
    </button>
  );
}

type Summary = ReturnType<typeof dayOverview> & { stops: number; legs: number };

function duration(value: number, unknown: number, count: number, estimate = false) {
  if (!count) return '—';
  if (unknown === count) return 'TBD';
  return `${estimate ? '≈ ' : ''}${formatMinutes(value)}${unknown ? ` · ${unknown} missing` : ''}`;
}

function Totals({ summary }: { summary: Summary }) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium tabular-nums">
      <span>Stay <strong>{duration(summary.visits, summary.unknownVisits, summary.stops)}</strong></span>
      <span>Travel <strong>{duration(summary.travel, summary.unknownLegs, summary.legs, true)}</strong></span>
    </span>
  );
}

export default function TripOverview({ trip, days, allDays, defaultMode, onOpenDay, onShowDayMap }: Props) {
  const range = tripDateRange(trip);
  const dates = range ? new Intl.DateTimeFormat('en', { dateStyle: 'medium' })
    .formatRange(parseISO(range.start), parseISO(range.end)) : 'Dates not set';
  // Sum each day's legs separately so the overnight gap is never treated as travel.
  const totals: Summary = { visits: 0, travel: 0, unknownVisits: 0, unknownLegs: 0, stops: 0, legs: 0 };
  const routes = days.map(day => {
    const items = allDays[day];
    const summary = { ...dayOverview(items, defaultMode), stops: items.length, legs: Math.max(0, items.length - 1) };
    totals.stops += summary.stops;
    totals.legs += summary.legs;
    totals.visits += summary.visits;
    totals.travel += summary.travel;
    totals.unknownVisits += summary.unknownVisits;
    totals.unknownLegs += summary.unknownLegs;
    return { day, items, summary, date: dateForTripDay(trip, day) };
  });

  return (
    <section aria-label="Trip overview" className="space-y-3">
      <header className="rounded-2xl bg-[var(--accent-soft)] p-4 text-[var(--accent-soft-fg)] sm:p-5">
        <h3 className="break-words font-display text-xl font-bold">{trip.destination?.trim() || trip.name}</h3>
        <p className="mt-1 text-sm font-medium">
          {dates}{range && ` · ${range.days} ${range.days === 1 ? 'day' : 'days'}`}
        </p>
        {trip.description?.trim() && <p className="mt-3 whitespace-pre-wrap break-words text-sm">{trip.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--accent-soft-border)] pt-3">
          <strong className="text-sm">{totals.stops} {totals.stops === 1 ? 'stop' : 'stops'}</strong>
          <Totals summary={totals} />
        </div>
      </header>
      {routes.map(({ day, items, summary, date }) => (
        <article key={day} className="card flex items-start gap-1 p-2 hover:border-[var(--border)] sm:p-3">
          <button type="button" onClick={() => onOpenDay(day)}
            className="group min-w-0 flex-1 rounded-xl p-2 text-left text-[var(--text-primary)]">
            <span className="flex items-center gap-2">
              <span className="font-bold text-[var(--accent-text)] group-hover:underline">Day {day + 1}</span>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {date ? format(parseISO(date), 'EEE, MMM d') : range ? 'Outside trip dates' : ''}
              </span>
              <svg width="16" height="16" aria-hidden="true" className="ml-auto shrink-0" viewBox="0 0 16 16"
                stroke="currentColor" fill="none" strokeWidth="1.75"><path d="m6 3 5 5-5 5" /></svg>
            </span>
            {items.length ? (
              <>
                <span className="my-3 flex flex-wrap items-center gap-2">
                  {items.map(({ id, title, category }, index) => (
                    <span key={id} className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-sm font-semibold">
                      {index > 0 && <span className="text-[var(--text-muted)]" aria-hidden="true">→</span>}
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-xs ${getCategoryBadgeClasses(category)}`}>
                        {index + 1}<CategoryIcon category={category} />
                        <span className="sr-only">{category || 'Attraction'}</span>
                      </span>
                      <span className="min-w-0 break-words">{title}</span>
                    </span>
                  ))}
                </span>
                <span className="text-[var(--text-secondary)]"><Totals summary={summary} /></span>
              </>
            ) : <span className="mt-1 block text-sm text-[var(--text-muted)]">No stops planned</span>}
          </button>
          {items.some(located) && <DayMapButton day={day} onShowDayMap={onShowDayMap} />}
        </article>
      ))}
    </section>
  );
}
