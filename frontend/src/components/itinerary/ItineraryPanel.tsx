'use client';
import { useState, useMemo } from 'react';
import { addDays } from 'date-fns';
import { useTripStore } from '@/lib/stores/tripStore';
import { ItineraryItem, Trip } from '@/types';
import { itineraryApi } from '@/lib/api';
import { downloadTripIcs } from '@/lib/ics';
import AddItemModal from './AddItemModal';
import EditItemModal from './EditItemModal';
import dynamic from 'next/dynamic';
const CalendarView = dynamic(() => import('./CalendarView'), { ssr: false });
import ListView from './ListView';

interface Props {
  tripId: string;
  userId: string;
  trip?: Trip | null;
}

function localDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Parse trip start as a local calendar day (avoid UTC date-only shift). */
export function parseTripStartLocal(startDate?: string | null): Date {
  const raw = startDate?.substring(0, 10);
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T00:00:00`);
  }
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export default function ItineraryPanel({ tripId, userId, trip }: Props) {
  const { items, deleteItem } = useTripStore();
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const [prefilledStartTime, setPrefilledStartTime] = useState<string | undefined>(undefined);
  const [prefilledEndTime, setPrefilledEndTime] = useState<string | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [icsMessage, setIcsMessage] = useState<string | null>(null);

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
    setAddDayIndex(dayIdx);
    setPrefilledStartTime(start);
    setPrefilledEndTime(end);
    const calculatedDate = addDays(tripStartDate, dayIdx);
    setPrefilledDate(dateStr || localDateString(calculatedDate));
    setShowAdd(true);
  };

  const handleExportIcs = () => {
    if (!trip) return;
    if (items.length === 0) {
      setIcsMessage('Add at least one activity before exporting.');
      return;
    }
    try {
      downloadTripIcs(trip, items);
      setIcsMessage('Calendar file downloaded.');
    } catch (err) {
      console.error(err);
      setIcsMessage('Could not export calendar file.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title & View Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#2c3a37] tracking-tight">Trip Itinerary</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">Plan and view your trip timeline</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportIcs}
            disabled={!trip}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-ink-800 disabled:opacity-50 transition-all"
            title="Download itinerary as .ics for Google Calendar, Apple Calendar, Outlook"
          >
            Export .ics
          </button>

          <div className="inline-flex rounded-xl bg-ink-900 p-1 border border-[var(--border)] shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                viewMode === 'list'
                  ? 'bg-sand-400 text-ink-950 shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              List view
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                viewMode === 'calendar'
                  ? 'bg-sand-400 text-ink-950 shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Calendar view
            </button>
          </div>
        </div>
      </div>

      {icsMessage && (
        <p className="text-xs text-[var(--text-muted)]" role="status">
          {icsMessage}
        </p>
      )}

      {viewMode === 'calendar' && trip ? (
        <CalendarView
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
        />
      ) : (
        <ListView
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
          dayIndex={addDayIndex}
          defaultOrder={items.filter(i => i.dayIndex === addDayIndex).length}
          prefilledStartTime={prefilledStartTime}
          prefilledEndTime={prefilledEndTime}
          prefilledDate={prefilledDate}
          onClose={() => {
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
          onClose={() => setEditItem(null)}
        />
      )}
    </div>
  );
}

function EmptyState({
  onAdd,
  onSwitchToCalendar,
}: {
  onAdd: () => void;
  onSwitchToCalendar: () => void;
}) {
  return (
    <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--bg-primary)]/50 mb-4 border border-[var(--border)]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M12 12h.01M12 16h.01M8 12h.01M8 16h.01"/>
        </svg>
      </div>
      <h3 className="font-display text-lg font-semibold text-[#2c3a37] mb-1">No activities planned</h3>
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
          className="btn-ghost text-xs px-4 py-2"
        >
          Open calendar
        </button>
      </div>
    </div>
  );
}
