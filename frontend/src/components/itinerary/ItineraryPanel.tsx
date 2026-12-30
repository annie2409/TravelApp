'use client';
import { useState, useMemo, useRef } from 'react';
import { addDays } from 'date-fns';
import { useTripStore } from '@/lib/stores/tripStore';
import { ItineraryItem, Trip, Place } from '@/types';
import { itineraryApi } from '@/lib/api';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import { downloadItineraryCalendar } from '@/lib/itineraryCalendar';
import { nextDayOrder, tripDateRange } from '@/lib/tripDates';
import AddItemModal from './AddItemModal';
import EditItemModal from './EditItemModal';
import GoogleMapsExportModal from './GoogleMapsExportModal';
import dynamic from 'next/dynamic';
const CalendarView = dynamic(() => import('./CalendarView'), { ssr: false });
import ListView from './ListView';

export { parseTripStartLocal };

interface Props {
  tripId: string;
  userId: string;
  trip?: Trip | null;
  initialPlace?: Place;
  onFinishPlan?: () => void;
}

function localDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ItineraryPanel({ tripId, userId, trip, initialPlace, onFinishPlan }: Props) {
  const { items, deleteItem } = useTripStore();
  const [showAdd, setShowAdd] = useState(!!initialPlace);
  const estimates = useRef(new Map<string, number>());
  const [exportMessage, setExportMessage] = useState('');
  const exportCalendar = () => {
    if (!trip || !items.length) return;
    try {
      const { legs, gaps } = downloadItineraryCalendar(trip, items, estimates.current);
      setExportMessage(
        `Import the .ics file in Google Calendar under Settings → Import & export. Activities: ${items.length}. Travel legs: ${legs}.` +
        (gaps ? ` For ${gaps} without a route estimate, travel fills the gap between stops.` : '')
      );
    } catch {
      setExportMessage('Could not download the calendar. Check trip dates and activity times, then try again.');
    }
  };
  const [showMapsExport, setShowMapsExport] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const [prefilledStartTime, setPrefilledStartTime] = useState<string | undefined>(undefined);
  const [prefilledEndTime, setPrefilledEndTime] = useState<string | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');

  const range = tripDateRange(trip);
  const tripStartDate = useMemo(
    () => parseTripStartLocal(trip?.startDate),
    [trip?.startDate]
  );

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this activity?')) return;
    try {
      await itineraryApi.delete(id);
      deleteItem(id);
    } catch (e) {
      console.error(e);
    }
  };

  const openAdd = (
    dayIdx: number,
    start?: string,
    end?: string,
    dateStr?: string
  ) => {
    if (range && (dayIdx < 0 || dayIdx >= range.days)) return;
    setAddDayIndex(dayIdx);
    setPrefilledStartTime(start);
    setPrefilledEndTime(end);
    const calculatedDate = addDays(tripStartDate, dayIdx);
    setPrefilledDate(!trip || range ? dateStr || localDateString(calculatedDate) : undefined);
    setShowAdd(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-3 sm:space-y-4">
      {/* Title & View Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="contents">
          <h2 className="sr-only sm:not-sr-only font-display text-2xl font-semibold text-[var(--text-primary)] tracking-tight">Trip Itinerary</h2>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setShowMapsExport(true)}
            disabled={!trip}
            aria-label="Export to Google Maps"
            className="btn-secondary order-last text-xs min-h-10 px-3 py-1.5"
            title="Open trip route in Google Maps or download a Google My Maps (.kml) file"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M12 21s-7-5.686-7-11a7 7 0 1114 0c0 5.314-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>Export<span className="hidden sm:inline"> to Google Maps</span></span>
          </button>

          <button
            type="button"
            className="btn-secondary order-last text-xs min-h-10 px-3 py-1.5"
            disabled={!trip || !items.length || (!trip.startDate && items.some(item => !item.date))}
            onClick={exportCalendar}
            aria-label="Export itinerary to Google Calendar"
            title="Download all dated activities and travel between stops as a Google Calendar file (.ics)"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
            </svg>
            Google Calendar
          </button>
          <div className="segmented">
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`segmented-item capitalize ${
                viewMode === 'list' ? 'segmented-item-active' : ''
              }`}
            >
              List<span className="hidden sm:inline"> view</span>
            </button>
            <button
              type="button"
              disabled={Boolean(trip && !range)}
              title={trip && !range ? 'Set trip dates to use calendar view' : undefined}
              aria-pressed={viewMode === 'calendar'}
              aria-label="Calendar view"
              onClick={() => setViewMode('calendar')}
              className={`segmented-item capitalize ${
                viewMode === 'calendar' ? 'segmented-item-active' : ''
              }`}
            >
              Calendar<span className="hidden sm:inline"> view</span>
            </button>
          </div>
        </div>
      </div>

      {exportMessage && <p role="status" className="text-sm text-[var(--text-secondary)]">{exportMessage}</p>}

      {viewMode === 'calendar' && trip && range ? (
        <CalendarView
          key={`${trip.startDate}/${trip.endDate}`}
          trip={trip}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={openAdd}
        />
      ) : items.length === 0 ? (
        <EmptyState
          onAdd={() => openAdd(0)}
          onSwitchToCalendar={() => setViewMode('calendar')}
          calendarAvailable={Boolean(!trip || range)}
        />
      ) : (
        <ListView
          estimates={estimates}
          trip={trip as Trip}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={openAdd}
        />
      )}

      {showAdd && (
        <AddItemModal
          tripId={tripId}
          trip={trip}
          dayIndex={addDayIndex}
          defaultOrder={nextDayOrder(items, addDayIndex)}
          prefilledStartTime={prefilledStartTime}
          prefilledEndTime={prefilledEndTime}
          prefilledDate={prefilledDate}
          initialPlace={initialPlace}
          onClose={() => {
            if (initialPlace) onFinishPlan?.();
            setShowAdd(false);
            setPrefilledStartTime(undefined);
            setPrefilledEndTime(undefined);
            setPrefilledDate(undefined);
          }}
        />
      )}

      {editItem && (
        <EditItemModal
          item={editItem}
          trip={trip}
          onClose={() => setEditItem(null)}
        />
      )}

      {showMapsExport && trip && (
        <GoogleMapsExportModal
          trip={trip}
          items={items}
          onClose={() => setShowMapsExport(false)}
          onAddActivity={() => {
            setShowMapsExport(false);
            openAdd(0);
          }}
        />
      )}
    </div>
  );
}

function EmptyState({
  onAdd,
  onSwitchToCalendar,
  calendarAvailable,
}: {
  onAdd: () => void;
  onSwitchToCalendar: () => void;
  calendarAvailable: boolean;
}) {
  return (
    <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--bg-primary)]/50 mb-4 border border-[var(--border)]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M12 12h.01M12 16h.01M8 12h.01M8 16h.01"/>
        </svg>
      </div>
      <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] mb-1">No activities planned</h3>
      <p className="text-xs text-[var(--text-muted)] mb-5 max-w-sm mx-auto">
        Start scheduling sights, meals, and bookings to build your complete itinerary.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button onClick={onAdd} className="btn-primary text-xs px-4 py-2">
          Create First Activity
        </button>
        <button
          type="button"
          onClick={onSwitchToCalendar}
          disabled={!calendarAvailable}
          title={!calendarAvailable ? 'Set trip dates to use the calendar' : undefined}
          className="btn-ghost text-xs px-4 py-2"
        >
          Open calendar
        </button>
      </div>
    </div>
  );
}
