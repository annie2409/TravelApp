'use client';
// src/components/ui/JoinTripModal.tsx
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage, tripsApi } from '@/lib/api';
import { parseTripLinkInput } from '@/lib/shareSnapshot';
import Modal from './Modal';

interface Props {
  onClose: () => void;
  onJoined: (tripId: string) => void;
}

export default function JoinTripModal({ onClose, onJoined }: Props) {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTripLinkInput(input);
    if (!parsed) {
      setError('Please paste an invite or share link');
      return;
    }
    if (parsed.kind === 'share') {
      onClose();
      router.push(`/share/${encodeURIComponent(parsed.token)}`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await tripsApi.join(parsed.code);
      onJoined(res.data.tripId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired invite link'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Open or Join a Trip" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-[var(--text-muted)]">
          Paste a collaborator invite link to join with edit access, or a shared trip link to view
          and request access.
        </p>

        <div>
          <label htmlFor="join-trip-link-input" className="label">
            Invite or Share Link
          </label>
          <input
            id="join-trip-link-input"
            className="input"
            placeholder="Paste trip invite or share link"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError('');
            }}
            required
            autoFocus
          />
        </div>

        {error && <p className="text-sm font-medium text-[var(--status-danger-fg)]">{error}</p>}

        <div className="flex gap-2 justify-end pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Opening…' : 'Continue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
