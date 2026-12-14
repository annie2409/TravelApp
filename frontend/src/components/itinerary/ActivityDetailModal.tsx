'use client';
import { formatActivityBudget } from '@/lib/activityCurrencies';
import TripComments from '@/components/trip/TripComments';
import { ItineraryItem } from '@/types';
import Modal from '@/components/ui/Modal';
import { format, addDays } from 'date-fns';
import { resolveActivityTimeZone } from '@/lib/activityTimeZone';
import { buildGoogleCalendarEventUrl } from '@/lib/googleCalendar';
import { useTripStore } from '@/lib/stores/tripStore';

import {
  getCategoryBadgeClasses,
  getStatusBadgeClasses,
} from '@/lib/designTokens';

interface Props {
  item: ItineraryItem;
  tripStartDate: Date;
  tripName?: string | null;
  tripStartDateStr?: string | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCopy?: () => void;
}

export default function ActivityDetailModal({
  item,
  tripStartDate,
  tripName,
  tripStartDateStr,
  onClose,
  onEdit,
  onDelete,
  onCopy,
}: Props) {
  const { setFocusedItemId, setActiveTab } = useTripStore();
  const itemDate = addDays(tripStartDate, item.dayIndex);
  const categoryClasses = getCategoryBadgeClasses(item.category);
  const statusClasses = getStatusBadgeClasses(item.status);
  const resolvedTz = resolveActivityTimeZone({
    lat: item.lat,
    lng: item.lng,
    location: item.location,
    timeZone: item.timeZone,
    timeZoneManual: item.timeZoneManual,
  });
  const googleCalendarUrl = buildGoogleCalendarEventUrl(item, {
    tripName,
    tripStartDate: tripStartDateStr || format(tripStartDate, 'yyyy-MM-dd'),
  });

  const queryText =
    item.location ||
    (item.lat != null && item.lng != null ? `${item.lat},${item.lng}` : item.title);
  const mapsUrl = item.placeId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}&query_place_id=${encodeURIComponent(item.placeId)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`;

  const handleLocationClick = () => {
    if (item.lat !== undefined && item.lat !== null && item.lng !== undefined && item.lng !== null) {
      setFocusedItemId(item.id);
      setActiveTab('map');
      onClose();
    }
  };

  return (
    <Modal title="Activity Details" onClose={onClose} width="max-w-md">
      <div className="space-y-5">
        {/* Header Title with badges */}
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] leading-tight mb-2">
            {item.title}
          </h2>
          <div className="flex flex-wrap gap-2">
            <span className={`badge ${categoryClasses}`}>
              {item.category || 'Attraction'}
            </span>
            <span className={statusClasses}>
              {item.status || 'Planned'}
            </span>
          </div>
        </div>

        {/* Detailed parameters */}
        <div className="space-y-3.5 border-t border-b border-[var(--border-subtle)] py-4 text-sm text-[var(--text-secondary)]">
          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">📅</span>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">Day {item.dayIndex + 1}</p>
              <p className="text-xs text-[var(--text-muted)]">{format(itemDate, 'eeee, MMMM d, yyyy')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">⏰</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[var(--text-primary)]">Time</p>
              <p className="text-xs text-[var(--text-muted)]">
                {item.startTime ? `${item.startTime}${item.endTime ? ` – ${item.endTime}` : ''}` : 'All Day'}
                {` · ${resolvedTz.timeZone}`}
              </p>
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="detail-gcal-export"
                className="btn-soft text-[11px] px-3 py-1.5 rounded-lg mt-1.5"
              >
                📅 Add to Google Calendar
              </a>
            </div>
          </div>

          {item.location && (
            <div className="flex items-start gap-3">
              <span className="w-5 text-center text-base">📍</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[var(--text-primary)]">Location</p>
                <p
                  onClick={handleLocationClick}
                  className="text-xs text-[var(--text-secondary)] truncate cursor-pointer hover:underline hover:text-[var(--accent-text)] transition-colors"
                  title="Show on map"
                >
                  {item.location}
                </p>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-soft text-[11px] px-3 py-1.5 rounded-lg mt-1.5"
                >
                  📍 Open in Google Maps
                </a>
              </div>
            </div>
          )}

          {item.budget !== undefined && item.budget !== null && (
            <div className="flex items-start gap-3">
              <span className="w-5 text-center text-base">💵</span>
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Budget</p>
                <p className="text-xs text-[var(--text-muted)]">{formatActivityBudget(item.budget, item.budgetCurrency)}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">👤</span>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">Added By</p>
              <p className="text-xs text-[var(--text-muted)]">{item.createdBy?.name || 'Unknown'}</p>
            </div>
          </div>
        </div>

        {/* Notes */}
        <TripComments kind="activity" tripId={item.tripId} targetId={item.id} />

        {item.notes && (
          <div>
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Notes</h4>
            <p className="text-xs italic bg-[var(--input-bg)] border-l-2 border-[var(--accent-primary)] p-3 rounded-r-xl text-[var(--text-secondary)] whitespace-pre-wrap">
              {item.notes}
            </p>
          </div>
        )}

        {/* Buttons / Actions */}
        <div className="flex flex-wrap gap-2 justify-between pt-2">
          <div className="flex gap-2">
            <button
              onClick={onEdit}
              className="btn-primary text-xs px-3.5 py-2"
            >
              ✎ Edit
            </button>
            {onCopy && (
              <button
                onClick={onCopy}
                className="btn-secondary text-xs px-3.5 py-2"
              >
                Copy
              </button>
            )}
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={onDelete}
              className="btn-danger text-xs px-3.5 py-2"
            >
              ✕ Delete
            </button>
            <button
              onClick={onClose}
              className="btn-secondary text-xs px-3.5 py-2"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
