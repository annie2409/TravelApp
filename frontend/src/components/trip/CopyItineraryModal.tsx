import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/ui/Modal';
import { tripsApi } from '@/lib/api';

type Props = {
  trip: { id: string; name: string };
  shareToken?: string;
  isMember: boolean;
  onClose: () => void;
};

export default function CopyItineraryModal({ trip, shareToken, isMember, onClose }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const id = await tripsApi.copy(trip.id, shareToken);
      router.push(`/trip/${id}`);
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Modal title="Copy itinerary?" onClose={() => { if (!busy) onClose(); }}>
      <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
        <p className="[overflow-wrap:anywhere]">
          You’ll own a private copy of <strong>{trip.name}</strong>. Every day keeps its dates, times,
          transport and notes. {isMember ? 'Budgets are included.' : 'Budgets stay private.'}
        </p>
        <p>Activities reset to Planned. Members, invitations, chat and comments stay with the original trip.</p>
        {failed && (
          <p role="alert" className="text-[var(--status-danger-fg)]">
            Couldn’t confirm the copy. Check your trips before trying again.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary min-h-11" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary min-h-11" disabled={busy} onClick={() => void copy()}>
            {busy ? 'Copying…' : 'Create copy'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
