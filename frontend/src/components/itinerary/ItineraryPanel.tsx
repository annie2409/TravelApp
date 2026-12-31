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
import CalendarAgenda from './CalendarAgenda';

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
    <div className="min-w-0 space-y-3 sm:space-y-4">
      {exportMessage && <p role="status" className="text-sm text-[var(--text-secondary)]">{exportMessage}</p>}
      {trip && (
        <CalendarAgenda
          key={JSON.stringify([userId, trip.id])}
          defaultMode={trip.defaultTransportMode}
          estimates={estimates}
          trip={trip}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={openAdd}
          sideMap={sideMap}
          onShowDayMap={onShowDayMap}
          mapButton={
            <button type="button" className="btn-secondary hidden min-h-11 px-3 py-2 text-sm lg:inline-flex"
              aria-expanded={sideMap} onClick={() => setSideMap(open => !open)}>
              <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15" />
              </svg>
              {sideMap ? 'Hide map' : 'Show map'}
            </button>
          }
          exportButton={
            <button
              type="button"
              className="btn-secondary min-h-11 min-w-11 shrink-0 px-2 py-2 text-sm sm:px-3"
              aria-label="Export"
              title="Export itinerary"
              aria-haspopup="dialog"
              aria-expanded={exportDialog === 'options'}
              disabled={!trip}
              onClick={() => setExportDialog('options')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6" />
              </svg>
              <span className="hidden sm:inline">Export</span>
            </button>
          }
        />
      )}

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
