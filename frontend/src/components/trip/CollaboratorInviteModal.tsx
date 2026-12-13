'use client';
import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Trip, TripJoinRequest } from '@/types';
import { getApiErrorMessage, tripsApi } from '@/lib/api';
import { buildTripInviteUrl } from '@/lib/shareSnapshot';
import { useTripStore } from '@/lib/stores/tripStore';
import Avatar from '@/components/ui/Avatar';
import Modal from '@/components/ui/Modal';

interface Props {
  trip: Trip;
  onClose: () => void;
  onMembersChanged?: () => void;
}

export default function CollaboratorInviteModal({
  trip,
  onClose,
  onMembersChanged,
}: Props) {
  const joinRequests = useTripStore((s) => s.joinRequests);
  const setJoinRequests = useTripStore((s) => s.setJoinRequests);
  const removeJoinRequest = useTripStore((s) => s.removeJoinRequest);

  const [copied, setCopied] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null
  );

  const inviteUrl =
    typeof window !== 'undefined'
      ? buildTripInviteUrl(window.location.origin, trip.inviteCode)
      : `/join/${encodeURIComponent(trip.inviteCode)}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    let active = true;
    setLoadingRequests(true);
    tripsApi
      .listJoinRequests(trip.id)
      .then((res) => {
        if (active) setJoinRequests(res.data);
      })
      .catch(() => {
        // Keep existing store state if offline
      })
      .finally(() => {
        if (active) setLoadingRequests(false);
      });
    return () => {
      active = false;
    };
  }, [trip.id, setJoinRequests]);

  const handleCopy = async () => {
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({
        tone: 'danger',
        message: 'Could not copy invite link. Please try again.',
      });
    }
  };

  const handleNativeShare = async () => {
    setFeedback(null);
    try {
      await navigator.share({
        title: `Collaborate on ${trip.name}`,
        text: `Join me on WanderSync to plan and edit "${trip.name}":`,
        url: inviteUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      await handleCopy();
    }
  };

  const handleRespond = async (
    request: TripJoinRequest,
    decision: 'APPROVE' | 'DECLINE'
  ) => {
    setActingId(request.id);
    setFeedback(null);
    try {
      await tripsApi.respondJoinRequest(request.id, decision);
      removeJoinRequest(request.id);
      if (decision === 'APPROVE') {
        setFeedback({
          tone: 'success',
          message: `${request.userName} now has edit access to ${trip.name}.`,
        });
        onMembersChanged?.();
      } else {
        setFeedback({
          tone: 'success',
          message: `Declined join request from ${request.userName}.`,
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'danger',
        message: getApiErrorMessage(err, 'Could not update join request.'),
      });
    } finally {
      setActingId(null);
    }
  };

  return (
    <Modal title="Invite Collaborators" onClose={onClose} width="max-w-lg">
      <div className="space-y-6">
        {/* Direct Edit-Access Invite Link */}
        <div className="rounded-xl border border-[var(--warm-soft-border)] bg-[var(--warm-soft)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="badge-warm">Collaborator Link · Edit Access</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--warm-soft-fg)]">
            Anyone you send this invite link to can sign up or log in and immediately edit the
            itinerary, suggest places, vote, and join trip chat.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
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
                  Invite Link Copied!
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M19 8v6M22 11h-6" />
                  </svg>
                  Copy Invite Link
                </>
              )}
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="btn-secondary justify-center min-h-11"
              >
                Share…
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.tone === 'success'
                ? 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]'
                : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Pending Join Requests */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Pending Join Requests
            </h4>
            {joinRequests.length > 0 && (
              <span className="badge-warning">{joinRequests.length} waiting</span>
            )}
          </div>

          {loadingRequests && joinRequests.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-2">Checking requests…</p>
          ) : joinRequests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
              No pending requests right now. People viewing your shared read-only link can request
              edit access here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {joinRequests.map((req) => {
                const isBusy = actingId === req.id;
                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={req.userName} avatar={req.userAvatar} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {req.userName}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {req.userEmail}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                        {formatDistanceToNow(new Date(req.createdAt), { addSuffix: true })}
                      </span>
                    </div>

                    {req.note && (
                      <p className="text-xs text-[var(--text-secondary)] italic border-l-2 border-[var(--accent-primary)] pl-2.5 py-0.5">
                        &ldquo;{req.note}&rdquo;
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRespond(req, 'DECLINE')}
                        className="btn-secondary text-xs px-3 py-1.5 min-h-9"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRespond(req, 'APPROVE')}
                        className="btn-primary text-xs px-3.5 py-1.5 min-h-9"
                      >
                        {isBusy ? 'Saving…' : 'Approve Edit Access'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Current Trip Collaborators */}
        <div className="space-y-2.5 pt-1 border-t border-[var(--border-subtle)]">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Trip Collaborators ({trip.members.length})
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {trip.members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={member.user.name} avatar={member.user.avatar} size="xs" />
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {member.user.name}
                  </span>
                </div>
                <span
                  className={
                    member.role === 'OWNER' ? 'badge-sage' : 'badge-neutral'
                  }
                >
                  {member.role === 'OWNER' ? 'Owner' : 'Can edit'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
