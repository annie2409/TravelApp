'use client';
// src/components/ui/TripHeader.tsx
import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Trip } from '@/types';
import Avatar from './Avatar';
import AppearanceControl from './AppearanceControl';
import NotificationBell from './NotificationBell';
import { useAuthStore } from '@/lib/stores/authStore';
import { useTripStore } from '@/lib/stores/tripStore';
import ProfileModal from './ProfileModal';
import ShareTripModal from '@/components/trip/ShareTripModal';
import CollaboratorInviteModal from '@/components/trip/CollaboratorInviteModal';
import EditTripDatesModal from './EditTripDatesModal';
import { extractYmd } from '@/lib/googleCalendar';

interface Props {
  trip: Trip;
  onBack: () => void;
  openInviteInitially?: boolean;
  onInviteModalClosed?: () => void;
  onMembersChanged?: () => void;
  onDatesChanged?: (trip: Trip) => void;
}

export default function TripHeader({
  trip,
  onBack,
  openInviteInitially = false,
  onInviteModalClosed,
  onMembersChanged,
  onDatesChanged,
}: Props) {
  const [activeDialog, setActiveDialog] = useState<'share' | 'invite' | 'dates' | null>(
    openInviteInitially ? 'invite' : null
  );
  const [showProfile, setShowProfile] = useState(false);
  const { user } = useAuthStore();
  const items = useTripStore((s) => s.items);
  const joinRequests = useTripStore((s) => s.joinRequests);
  const pendingCount = joinRequests.length;

  useEffect(() => {
    if (openInviteInitially) {
      setActiveDialog('invite');
    }
  }, [openInviteInitially]);

  const handleCloseInvite = () => {
    setActiveDialog(null);
    onInviteModalClosed?.();
  };

  const summary = (
    <div className="min-w-0">
      <h1 className="font-display font-semibold text-[var(--text-primary)] text-lg tracking-tight break-words sm:truncate sm:text-base">
        {trip.name}
      </h1>
      <div className="flex items-center gap-1 min-w-0 text-[11px] sm:text-xs text-[var(--text-muted)]">
        <span className="truncate">
          {trip.destination}{trip.destination && trip.startDate && ' · '}
          {trip.startDate && format(new Date(extractYmd(trip.startDate) + 'T00:00:00'), 'MMM d')}
          {trip.startDate && trip.endDate && ' – '}
          {trip.endDate && format(new Date(extractYmd(trip.endDate) + 'T00:00:00'), 'MMM d, yyyy')}
        </span>
        {onDatesChanged && <button type="button" className="shrink-0 font-semibold underline text-[var(--accent-primary)] min-h-5" aria-label="Edit trip dates" onClick={() => setActiveDialog('dates')}>{trip.startDate && trip.endDate ? 'Edit dates' : 'Set dates'}</button>}
      </div>
    </div>
  );

  return (
    <>
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--canvas)] backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center gap-1.5 sm:gap-2.5">
          {/* Back */}
          <button
            onClick={onBack}
            aria-label="Back to trips"
            className="min-w-9 min-h-9 w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-all shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>

          {/* Logo dot */}
          <div className="hidden sm:block w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />

          <div className="min-w-0 flex-1">
            <div className="hidden sm:block">{summary}</div>
          </div>

          {/* Members preview with hover popup */}
          <div className="relative group hidden md:block shrink-0">
            <button
              type="button"
              onClick={() => setActiveDialog('invite')}
              aria-label="View trip collaborators"
              className="flex items-center -space-x-1.5 cursor-pointer"
            >
              {trip.members.slice(0, 5).map((m) => (
                <Avatar
                  key={m.userId}
                  name={m.user.name}
                  avatar={m.user.avatar}
                  size="xs"
                  className="ring-2 ring-[var(--bg-primary)]"
                />
              ))}
              {trip.members.length > 5 && (
                <div className="w-5 h-5 rounded-full bg-[var(--surface-subtle)] ring-2 ring-[var(--bg-primary)] flex items-center justify-center text-[9px] text-[var(--text-muted)] font-bold">
                  +{trip.members.length - 5}
                </div>
              )}
            </button>

            <div className="absolute right-0 top-full mt-1.5 hidden group-hover:block bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl p-3 w-56 z-50">
              <h5 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">
                Trip Members
              </h5>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {trip.members.map((m) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <Avatar name={m.user.name} avatar={m.user.avatar} size="xs" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {m.user.name}
                      </p>
                      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-tight font-medium">
                        {m.role.toLowerCase()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Share (Read-only preview link) */}
          <button
            type="button"
            onClick={() => setActiveDialog('share')}
            aria-label="Share"
            className="btn-secondary text-xs min-h-9 px-2.5 sm:px-3 py-1.5 shrink-0"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" />
            </svg>
            <span className="hidden min-[360px]:inline">Share</span>
          </button>

          {/* Invite (Collaborator edit link + join requests) */}
          <button
            type="button"
            onClick={() => setActiveDialog('invite')}
            aria-label="Invite"
            className="relative btn-soft text-xs min-h-9 px-2.5 sm:px-3 py-1.5 shrink-0"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M19 8v6M22 11h-6" />
            </svg>
            <span className="hidden min-[360px]:inline">Invite</span>
            {pendingCount > 0 && (
              <span
                data-testid="invite-pending-badge"
                className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[var(--status-warning-solid)] text-[var(--status-warning-solid-fg)] text-[10px] font-bold"
              >
                {pendingCount}
              </span>
            )}
          </button>

          <AppearanceControl variant="compact" />

          <NotificationBell />

          {user && (
            <button
              onClick={() => setShowProfile(true)}
              className="min-w-9 min-h-9 w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden hover:opacity-85 transition-opacity flex items-center justify-center shrink-0"
              title="My Profile"
              aria-label="My Profile"
            >
              <Avatar name={user.name} avatar={user.avatar} size="sm" />
            </button>
          )}
        </div>
      </nav>
      <div className="px-4 py-3 sm:hidden">{summary}</div>

      {activeDialog === 'dates' && onDatesChanged && <EditTripDatesModal trip={trip} items={items} onClose={() => setActiveDialog(null)} onSaved={onDatesChanged} />}

      {activeDialog === 'share' && (
        <ShareTripModal
          trip={trip}
          items={items}
          onClose={() => setActiveDialog(null)}
          onSwitchToInvite={() => setActiveDialog('invite')}
        />
      )}

      {activeDialog === 'invite' && (
        <CollaboratorInviteModal
          trip={trip}
          onClose={handleCloseInvite}
          onMembersChanged={onMembersChanged}
        />
      )}

      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </>
  );
}
