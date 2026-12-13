'use client';
import { useState } from 'react';
import { ItineraryItem, Trip } from '@/types';
import { buildTripShareUrl, resolveTripShareToken } from '@/lib/shareSnapshot';
import Modal from '@/components/ui/Modal';

interface Props {
  trip: Trip;
  items: ItineraryItem[];
  onClose: () => void;
  onSwitchToInvite: () => void;
}

export default function ShareTripModal({
  trip,
  items,
  onClose,
  onSwitchToInvite,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState('');

  const shareToken = resolveTripShareToken(trip, items);
  const shareUrl =
    typeof window !== 'undefined'
      ? buildTripShareUrl(window.location.origin, shareToken)
      : `/share/${encodeURIComponent(shareToken)}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    setShareError('');
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareError('Could not copy automatically. Please try again.');
    }
  };

  const handleNativeShare = async () => {
    setShareError('');
    try {
      await navigator.share({
        title: `${trip.name} · WanderSync`,
        text: `Check out our trip plan for ${trip.name} on WanderSync:`,
        url: shareUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      await handleCopy();
    }
  };

  return (
    <Modal title="Share Trip" onClose={onClose} width="max-w-md">
      <div className="space-y-5">
        <div className="rounded-xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="badge-sage">Read-Only Preview</span>
            <span className="text-xs font-medium text-[var(--accent-soft-fg)]">
              Anyone with link can view
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--accent-soft-fg)]">
            Share a clean preview of <span className="font-semibold">{trip.name}</span> — including
            destination, dates, daily itinerary, and map pins — without exposing edit controls or
            group chat. Visitors can also request to join if they want edit access.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className={`btn-primary flex-1 justify-center min-h-11 ${
              copied
                ? '!bg-[var(--status-success-solid)] !text-[var(--status-success-solid-fg)]'
                : ''
            }`}
          >
            {copied ? (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Share Link Copied!
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                </svg>
                Copy Share Link
              </>
            )}
          </button>

          {canNativeShare ? (
            <button
              type="button"
              onClick={handleNativeShare}
              className="btn-secondary justify-center min-h-11"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" />
              </svg>
              Share…
            </button>
          ) : (
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary justify-center min-h-11"
            >
              Preview Page
            </a>
          )}
        </div>

        {shareError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-danger-fg)]">
            {shareError}
          </p>
        )}

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Want someone to edit right away?
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Send a collaborator invite link for direct edit access.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToInvite}
            className="btn-soft text-xs px-3 py-2 shrink-0"
          >
            Invite Editors
          </button>
        </div>
      </div>
    </Modal>
  );
}
