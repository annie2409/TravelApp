'use client';
import TripComments from '@/components/trip/TripComments';
import { ItineraryItem } from '@/types';
import Modal from '@/components/ui/Modal';
import { format, addDays } from 'date-fns';
import { useTripStore } from '@/lib/stores/tripStore';

interface Props {
  item: ItineraryItem;
  tripStartDate: Date;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCopy?: () => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Attraction: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  Food: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  Hotel: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Shopping: { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200' },
  Transport: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  Other: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' },
};

export default function ActivityDetailModal({
  item,
  tripStartDate,
  onClose,
  onEdit,
  onDelete,
  onCopy,
}: Props) {
  const { setFocusedItemId, setActiveTab } = useTripStore();
  const itemDate = addDays(tripStartDate, item.dayIndex);
  const color = CATEGORY_COLORS[item.category || 'Attraction'] || CATEGORY_COLORS.Other;

  const mapsUrl = item.placeId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}&query_place_id=${item.placeId}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}`;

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
          <h2 className="text-xl font-bold text-[#2c3a37] leading-tight mb-2">
            {item.title}
          </h2>
          <div className="flex flex-wrap gap-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${color.bg} ${color.text} ${color.border}`}>
              {item.category || 'Attraction'}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
              item.status === 'Completed'
                ? 'bg-green-50 text-green-700 border-green-200'
                : item.status === 'Booked'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-yellow-50 text-yellow-700 border-yellow-200'
            }`}>
              {item.status || 'Planned'}
            </span>
          </div>
        </div>

        {/* Detailed parameters */}
        <div className="space-y-3.5 border-t border-b border-[var(--border)] py-4 text-sm text-[var(--text-secondary)]">
          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">📅</span>
            <div>
              <p className="font-semibold text-[#2c3a37]">Day {item.dayIndex + 1}</p>
              <p className="text-xs text-[var(--text-muted)]">{format(itemDate, 'eeee, MMMM d, yyyy')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">⏰</span>
            <div>
              <p className="font-semibold text-[#2c3a37]">Time</p>
              <p className="text-xs text-[var(--text-muted)]">
                {item.startTime ? `${item.startTime}${item.endTime ? ` – ${item.endTime}` : ''}` : 'All Day'}
              </p>
            </div>
          </div>

          {item.location && (
            <div className="flex items-start gap-3">
              <span className="w-5 text-center text-base">📍</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#2c3a37]">Location</p>
                <p
                  onClick={handleLocationClick}
                  className="text-xs text-[var(--text-muted)] truncate cursor-pointer hover:underline hover:text-sand-500 transition-colors"
                  title="Show on map"
                >
                  {item.location}
                </p>
                <button
                  onClick={handleLocationClick}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-sand-400 hover:bg-sand-300 px-3 py-1.5 rounded-lg transition-all mt-1.5"
                >
                  📍 Open in Maps
                </button>
              </div>
            </div>
          )}

          {item.budget !== undefined && item.budget !== null && (
            <div className="flex items-start gap-3">
              <span className="w-5 text-center text-base">💵</span>
              <div>
                <p className="font-semibold text-[#2c3a37]">Budget</p>
                <p className="text-xs text-[var(--text-muted)]">${item.budget}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <span className="w-5 text-center text-base">👤</span>
            <div>
              <p className="font-semibold text-[#2c3a37]">Added By</p>
              <p className="text-xs text-[var(--text-muted)]">{item.createdBy?.name || 'Unknown'}</p>
            </div>
          </div>
        </div>

        {/* Notes */}
        <TripComments kind="activity" tripId={item.tripId} targetId={item.id} />

        {item.notes && (
          <div>
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Notes</h4>
            <p className="text-xs italic bg-[#f0eee8]/40 border-l-2 border-sand-300 p-3 rounded-r-xl text-[var(--text-secondary)] whitespace-pre-wrap">
              {item.notes}
            </p>
          </div>
        )}

        {/* Buttons / Actions */}
        <div className="flex flex-wrap gap-2 justify-between pt-2">
          <div className="flex gap-2">
            <button
              onClick={onEdit}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sand-400 text-ink-950 hover:bg-sand-300 transition-all flex items-center gap-1"
            >
              ✎ Edit
            </button>
            {onCopy && (
              <button
                onClick={onCopy}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#f0eee8] text-[#2c3a37] hover:bg-[#e4e0d6] transition-all flex items-center gap-1"
              >
                Copy
              </button>
            )}
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={onDelete}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-red-50 text-red-600 hover:bg-red-100 transition-all flex items-center gap-1"
            >
              ✕ Delete
            </button>
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200 transition-all"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
