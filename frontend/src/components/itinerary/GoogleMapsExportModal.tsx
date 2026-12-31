'use client';

import { useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { withTravelModes } from '@/lib/legMinutes';
import {
  GOOGLE_MY_MAPS_URL,
  buildTripGoogleMapsExportPlan,
  downloadTripGoogleMyMapsKml,
  type ExportableMapStop,
} from '@/lib/googleMapsExport';
import type { ItineraryItem, Trip } from '@/types';

interface Props {
  trip: Trip;
  items: ItineraryItem[];
  onClose: () => void;
  onAddActivity?: () => void;
}

function summarizeStopTrail(stops: ExportableMapStop[], maxShown = 4): string {
  const names = stops.slice(0, maxShown).map((s) => s.title);
  const extra = stops.length - names.length;
  return extra > 0 ? `${names.join(' → ')} +${extra} more` : names.join(' → ');
}

export default function GoogleMapsExportModal({
  trip,
  items: activities,
  onClose,
  onAddActivity,
}: Props) {
  const [kmlMessage, setKmlMessage] = useState<string | null>(null);
  const [kmlError, setKmlError] = useState<string | null>(null);

  const items = useMemo(
    () => withTravelModes(activities, trip.defaultTransportMode),
    [activities, trip.defaultTransportMode]
  );
  const plan = useMemo(
    () => buildTripGoogleMapsExportPlan(trip, items),
    [trip, items]
  );

  const handleDownloadKml = () => {
    setKmlError(null);
    try {
      const filename = downloadTripGoogleMyMapsKml(trip, items);
      setKmlMessage(
        `Downloaded ${filename} — import it via “Create a new map → Import” in Google My Maps.`
      );
    } catch (err) {
      console.error(err);
      setKmlError('Could not generate the Google My Maps (.kml) file.');
    }
  };

  return (
    <Modal title="Export to Google Maps" onClose={onClose} width="max-w-lg">
      {plan.totalStops === 0 ? (
        <div
          data-testid="gmaps-export-empty"
          className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--input-bg)] p-6 text-center space-y-3"
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border border-[var(--accent-soft-border)] mx-auto">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M12 21s-7-5.686-7-11a7 7 0 1114 0c0 5.314-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </div>
          <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Add a location to export to Google Maps
          </h4>
          <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto leading-relaxed">
            {items.length === 0
              ? 'Add at least one activity with a place or address to open your route in Google Maps or download a custom map.'
              : `None of your ${items.length} planned ${
                  items.length === 1 ? 'activity has' : 'activities have'
                } a location yet. Add a place or address to at least one activity first.`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {onAddActivity ? (
              <button
                type="button"
                onClick={onAddActivity}
                className="btn-primary text-xs px-4 py-2"
              >
                + Add Activity
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary text-xs px-4 py-2"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Trip summary badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-sage">
              {plan.totalStops} mapped {plan.totalStops === 1 ? 'stop' : 'stops'}
            </span>
            <span className="badge-neutral">
              {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'}
            </span>
            {trip.destination ? (
              <span className="text-xs font-medium text-[var(--text-muted)] truncate">
                {trip.destination}
              </span>
            ) : null}
          </div>

          {/* Primary Google Maps Directions / Stop Section */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--input-bg)] p-4 space-y-3">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[var(--text-primary)]">
                {plan.totalStops === 1
                  ? 'Open Stop in Google Maps'
                  : 'Stops and routes in Google Maps'}
              </h4>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {plan.exceedsSingleRouteLimit
                  ? 'Open each part in order. Routes use one mode per link. Flights, ferries and custom transfers open map pins.'
                  : summarizeStopTrail(plan.tripChunks[0].stops)}
              </p>
            </div>

            {!plan.exceedsSingleRouteLimit && plan.primaryUrl ? (
              <a
                href={plan.primaryUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="gmaps-open-route-primary"
                className="btn-primary w-full text-sm"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M12 21s-7-5.686-7-11a7 7 0 1114 0c0 5.314-7 11-7 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                {plan.tripChunks[0].transferLabel ?? 'Open Route in Google Maps'}
                <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <div className="space-y-2" data-testid="gmaps-trip-chunks">
                {plan.tripChunks.map((chunk, idx) => (
                  <a
                    key={chunk.index}
                    href={chunk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${
                      idx === 0 ? 'btn-primary' : 'btn-secondary'
                    } w-full justify-between text-xs px-3.5 py-2.5`}
                  >
                    <span className="min-w-0 whitespace-normal text-left">{chunk.label}</span>
                    <span className="shrink-0" aria-hidden="true">
                      Open ↗
                    </span>
                  </a>
                ))}
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)]">
              Opens directly in Google Maps on desktop and launches the native Google Maps app on iOS &amp; Android.
            </p>
          </div>

          {/* Per-Day Routes when multi-day or >10 stops */}
          {plan.showPerDayRoutes ? (
            <div className="space-y-2" data-testid="gmaps-day-routes">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Routes by Day
              </h4>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {plan.days.map((day) => (
                  <div
                    key={day.dayIndex}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge-sage">Day {day.dayNumber}</span>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {day.dateLabel}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          · {day.stops.length}{' '}
                          {day.stops.length === 1 ? 'stop' : 'stops'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {summarizeStopTrail(day.stops, 3)}
                      </p>
                    </div>

                    {day.chunks.length === 1 ? (
                      <a
                        href={day.primaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary text-xs px-3 py-1.5 shrink-0 self-start sm:self-center"
                      >
                        {day.chunks[0].transferLabel ?? `Open Day ${day.dayNumber}`} ↗
                      </a>
                    ) : (
                      <div className="flex min-w-0 flex-col gap-1.5">
                        {day.chunks.map((chunk) => (
                          <a
                            key={chunk.index}
                            href={chunk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary text-[11px] px-2.5 py-1.5"
                          >
                            {chunk.label} ↗
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Google My Maps (.kml) custom map export */}
          <div className="rounded-2xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[var(--accent-soft-fg)]">
                Google My Maps Custom Map (.kml)
              </h4>
              <span className="badge bg-[var(--surface)] text-[var(--accent-soft-fg)] border-[var(--accent-soft-border)]">
                Unlimited pins
              </span>
            </div>
            <p className="text-xs text-[var(--accent-soft-fg)] leading-relaxed">
              Save the entire multi-day itinerary with Day folders, times, categories, notes, and pins to import at{' '}
              <span className="font-semibold">google.com/maps/d/</span>.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleDownloadKml}
                className="btn-secondary text-xs px-3.5 py-2"
              >
                Download for Google My Maps (.kml)
              </button>
              <a
                href={GOOGLE_MY_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost text-xs px-3 py-2 !text-[var(--accent-soft-fg)] hover:!bg-[var(--surface)]"
              >
                Open Google My Maps ↗
              </a>
            </div>
            {kmlMessage ? (
              <p
                role="status"
                className="text-xs font-medium text-[var(--status-success-fg)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-xl px-3 py-2"
              >
                {kmlMessage}
              </p>
            ) : null}
            {kmlError ? (
              <p
                role="alert"
                className="text-xs font-medium text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-xl px-3 py-2"
              >
                {kmlError}
              </p>
            ) : null}
          </div>

          {plan.skippedWithoutLocation > 0 ? (
            <p className="text-[11px] text-[var(--text-muted)]">
              Note: {plan.skippedWithoutLocation}{' '}
              {plan.skippedWithoutLocation === 1 ? 'activity' : 'activities'}{' '}
              without a location{' '}
              {plan.skippedWithoutLocation === 1 ? 'is' : 'are'} excluded until you add a place or address.
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
