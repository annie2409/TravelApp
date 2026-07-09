'use client';
import { useState, useMemo } from 'react';
import { addDays } from 'date-fns';
import { useTripStore } from '@/lib/stores/tripStore';
import { ItineraryItem, Trip } from '@/types';
import { itineraryApi } from '@/lib/api';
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

export default function ItineraryPanel({ tripId, userId, trip }: Props) {
  const { items, deleteItem } = useTripStore();
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const [prefilledStartTime, setPrefilledStartTime] = useState<string | undefined>(undefined);
  const [prefilledEndTime, setPrefilledEndTime] = useState<string | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');

  const tripStartDate = useMemo(() => {
    return trip?.startDate ? new Date(trip.startDate) : new Date();
  }, [trip?.startDate]);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this activity?')) return;
    try {
      await itineraryApi.delete(id);
      deleteItem(id);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title & View Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#2c3a37] tracking-tight">Trip Itinerary</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">Plan and view your trip timeline</p>
        </div>
        
        <div className="inline-flex rounded-xl bg-ink-900 p-1 border border-[var(--border)] shadow-sm">
          <button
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

      {items.length === 0 ? (
        <EmptyState onAdd={() => { setAddDayIndex(0); setShowAdd(true); }} />
      ) : viewMode === 'calendar' ? (
        <CalendarView
          trip={trip as Trip}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={(dayIdx, start, end, dateStr) => {
            setAddDayIndex(dayIdx);
            setPrefilledStartTime(start);
            setPrefilledEndTime(end);
            
            const calculatedDate = addDays(tripStartDate, dayIdx);
            const getLocalDateString = (d: Date) => {
              return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            };
            setPrefilledDate(dateStr || getLocalDateString(calculatedDate));
            setShowAdd(true);
          }}
        />
      ) : (
        <ListView
          trip={trip as Trip}
          userId={userId}
          onEditItem={setEditItem}
          onDeleteItem={handleDelete}
          onAddItem={(dayIdx, start, end, dateStr) => {
            setAddDayIndex(dayIdx);
            setPrefilledStartTime(start);
            setPrefilledEndTime(end);
            
            const calculatedDate = addDays(tripStartDate, dayIdx);
            const getLocalDateString = (d: Date) => {
              return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            };
            setPrefilledDate(dateStr || getLocalDateString(calculatedDate));
            setShowAdd(true);
          }}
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

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--bg-primary)]/50 mb-4 border border-[var(--border)]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M12 12h.01M12 16h.01M8 12h.01M8 16h.01"/>
        </svg>
      </div>
      <h3 className="font-display text-lg font-semibold text-[#2c3a37] mb-1">No activities planned</h3>
      <p className="text-xs text-[var(--text-muted)] mb-5 max-w-sm mx-auto">Start scheduling sights, meals, and bookings to build your complete itinerary.</p>
      <button onClick={onAdd} className="btn-primary text-xs px-4 py-2">Create First Activity</button>
    </div>
  );
}
