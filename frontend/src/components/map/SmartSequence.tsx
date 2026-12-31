import { sequenceDays, type SequenceEntry } from '@/lib/services/smartSequence';
import { useSmartSequence } from '@/lib/services/useSmartSequence';
import type { TransportModeName } from '@/lib/services/dayRoutePlanner';
import type { ItineraryItem } from '@/types';

interface Props {
  items: ItineraryItem[];
  tripId: string;
  tripStartDate?: string | null;
  defaultMode?: TransportModeName;
  day: number | 'all';
  onReorder: (entries: SequenceEntry[]) => void;
}

export default function SmartSequence({ items, tripId, tripStartDate, defaultMode, day, onReorder }: Props) {
  const days = sequenceDays(items, day);
  const { busy, message, canUndo, run } = useSmartSequence(tripId, tripStartDate, days, onReorder, defaultMode);
  if (!days.length) return null;

  return (
    <>
      <div className="flex items-center gap-2">
        {canUndo && (
          <button type="button" className="btn-ghost min-h-11 text-xs" disabled={busy}
            onClick={() => void run(true)}>
            Undo
          </button>
        )}
        <button type="button" className="btn-soft min-h-11 rounded-lg px-3 text-xs"
          disabled={busy} aria-busy={busy} aria-describedby="sequence-status" onClick={() => void run()}>
          Smart sequence
        </button>
      </div>
      <p id="sequence-status" role="status" className="basis-full text-xs text-[var(--text-secondary)]">
        {busy ? 'Checking travel times and opening hours…' : message ||
          `Sort ${day === 'all' ? 'each day' : 'Day ' + (day + 1)} by travel time and opening hours. Saved times stay fixed.`}
      </p>
    </>
  );
}
