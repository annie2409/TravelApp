'use client';
import { useEffect, useState, useMemo, useRef } from 'react';
import { addDays } from 'date-fns';
import { useTripStore } from '@/lib/stores/tripStore';
import { ItineraryItem, Trip, Place } from '@/types';
import { itineraryApi } from '@/lib/api';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import { tripHandbook } from '@/lib/tripHandbook';
import { downloadItineraryCalendar } from '@/lib/itineraryCalendar';
import { nextDayOrder, tripDateRange } from '@/lib/tripDates';
import Modal from '@/components/ui/Modal';
import TripAction from '@/components/trip/TripAction';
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
  onShowDayMap?: (day: number) => void;
}

function localDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ItineraryPanel({ tripId, userId, trip, initialPlace, onFinishPlan, onShowDayMap }: Props) {
  const { items, deleteItem } = useTripStore();
  const [showAdd, setShowAdd] = useState(!!initialPlace);
  const estimates = useRef(new Map<string, number>());
  const [exportMessage, setExportMessage] = useState('');
  const [exportDialog, setExportDialog] = useState<'options' | 'maps' | null>(null);
  const needsDates = !trip?.startDate && items.some(item => !item.date);
  const printHandbook = () => {
    if (!trip) return;
    const frame = document.createElement('iframe');
    frame.title = 'Trip handbook';
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    frame.sandbox.add('allow-modals', 'allow-same-origin');
    frame.onload = () => {
      const target = frame.contentWindow;
      if (!target) return frame.remove();
      target.addEventListener('afterprint', () => frame.remove(), { once: true });
      target.print();
    };
    frame.srcdoc = tripHandbook(trip, items);
    document.body.appendChild(frame);
    setExportDialog(null);
  };

  const exportCalendar = () => {
    if (!trip || !items.length || needsDates) return;
    setExportDialog(null);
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
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const [prefilledStartTime, setPrefilledStartTime] = useState<string | undefined>(undefined);
  const [prefilledEndTime, setPrefilledEndTime] = useState<string | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [sideMap, setSideMap] = useState(false);
  useEffect(() => {
    if (!sideMap) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeIfNarrow = () => { if (!desktop.matches) setSideMap(false); };
    closeIfNarrow();
    desktop.addEventListener('change', closeIfNarrow);
    return () => desktop.removeEventListener('change', closeIfNarrow);
  }, [sideMap]);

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
    <div className={`mx-auto space-y-3 sm:space-y-4 ${!sideMap || viewMode !== 'list' ? 'max-w-4xl' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only font-display text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:not-sr-only">
          Trip Itinerary
        </h2>
        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto">
          <div className="segmented" role="group" aria-label="Itinerary view">
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`segmented-item min-h-10 min-w-14 disabled:cursor-not-allowed disabled:text-[var(--disabled-fg)] ${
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
              className={`segmented-item min-h-10 min-w-14 disabled:cursor-not-allowed disabled:text-[var(--disabled-fg)] ${
                viewMode === 'calendar' ? 'segmented-item-active' : ''
              }`}
            >
              Calendar<span className="hidden sm:inline"> view</span>
            </button>
          </div>
          {viewMode === 'list' && trip && (
            <button type="button" className="btn-secondary hidden min-h-11 px-3 py-2 text-sm lg:inline-flex"
              aria-expanded={sideMap} onClick={() => setSideMap(open => !open)}>
              <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15" />
              </svg>
              {sideMap ? 'Hide map' : 'Show map'}
            </button>
          )}
          <button
            type="button"
            className="btn-secondary min-h-11 px-3 py-2 text-sm"
            aria-haspopup="dialog"
            aria-expanded={exportDialog === 'options'}
            disabled={!trip}
            onClick={() => setExportDialog('options')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6" />
            </svg>
            Export
          </button>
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
      ) : trip ? (
        <ListView
          key={JSON.stringify([userId, trip.id])}
          defaultMode={trip.defaultTransportMode}
          estimates={estimates}
          trip={trip}
          sideMap={sideMap}
          onShowDayMap={onShowDayMap}
          emptyState={<EmptyState
            onAdd={() => openAdd(0)}
            onSwitchToCalendar={() => setViewMode('calendar')}
            calendarAvailable={Boolean(range)}
          />}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={openAdd}
        />
      ) : null}

      {showAdd && (
        <AddItemModal
          userId={userId}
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

      {exportDialog === 'options' && (
        <Modal title="Export itinerary" onClose={() => setExportDialog(null)}>
          <div className="grid gap-3">
            <TripAction
              icon="download"
              label="Export itinerary to Google Calendar"
              disabled={!items.length || needsDates}
              description={!items.length
                ? 'Add an activity before exporting a calendar.'
                : needsDates
                  ? 'Set trip dates in Trip settings to export undated activities.'
                  : 'Download activities and travel times as a calendar file (.ics).'}
              onClick={exportCalendar}
            />
            <TripAction
              icon="book"
              label="Print trip handbook"
              disabled={!trip || !items.length}
              description="Print or save a PDF with each day’s stops, travel times and notes."
              onClick={printHandbook}
            />
            <TripAction
              icon="maps"
              label="Export to Google Maps"
              description="Open routes or download a My Maps file (.kml)."
              onClick={() => setExportDialog('maps')}
            />
          </div>
        </Modal>
      )}

      {exportDialog === 'maps' && trip && (
        <GoogleMapsExportModal
          trip={trip}
          items={items}
          onClose={() => setExportDialog(null)}
          onAddActivity={() => {
            setExportDialog(null);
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
    <div className="text-center px-4 py-10 sm:py-16 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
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
