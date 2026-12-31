'use client';
// src/components/ui/TripHeader.tsx
import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Trip } from '@/types';
import { TransportIcon } from '@/components/itinerary/TransportIcon';
import { resolveTransportMode, TRANSPORT_MODES, type TransportModeName } from '@/lib/services/dayRoutePlanner';
import { tripsApi } from '@/lib/api';
import Avatar from './Avatar';
import Modal from './Modal';
import CopyItineraryModal from '@/components/trip/CopyItineraryModal';
import TripAction from '@/components/trip/TripAction';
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
  onTransportChanged?: (mode: TransportModeName) => void;
  onDatesChanged?: (trip: Trip) => void;
}

export default function TripHeader({
  trip,
  onBack,
  openInviteInitially = false,
  onInviteModalClosed,
  onMembersChanged,
  onTransportChanged,
  onDatesChanged,
}: Props) {
  const [activeDialog, setActiveDialog] = useState<'settings' | 'copy' | 'share' | 'invite' | 'dates' | 'profile' | null>(
    openInviteInitially ? 'invite' : null
  );
  const [savingMode, setSavingMode] = useState<TransportModeName | null>(null);
  const [modeError, setModeError] = useState(false);
  const mode = savingMode ?? resolveTransportMode(trip.defaultTransportMode);

  async function saveMode(next: TransportModeName) {
    if (savingMode || next === mode) return;
    setSavingMode(next);
    setModeError(false);
    try {
      await tripsApi.update(trip.id, { defaultTransportMode: next });
      onTransportChanged?.(next);
    } catch {
      setModeError(true);
    } finally {
      setSavingMode(null);
    }
  }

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
      <div className="truncate text-xs text-[var(--text-muted)]">
          {trip.destination}{trip.destination && trip.startDate && ' · '}
          {trip.startDate && format(new Date(extractYmd(trip.startDate) + 'T00:00:00'), 'MMM d')}
          {trip.startDate && trip.endDate && ' – '}
          {trip.endDate && format(new Date(extractYmd(trip.endDate) + 'T00:00:00'), 'MMM d, yyyy')}
      </div>
    </div>
  );

  return (
    <>
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--canvas)] backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 h-14 flex items-center gap-2">
          {/* Back */}
          <button
            onClick={onBack}
            aria-label="Back to trips"
            className="size-11 sm:size-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-all shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>

          <div className="hidden min-w-0 flex-1 sm:block">{summary}</div>

          <button
            type="button"
            onClick={() => setActiveDialog('settings')}
            aria-haspopup="dialog"
            aria-expanded={activeDialog === 'settings'}
            aria-label="Trip settings"
            aria-describedby={pendingCount ? 'pending-requests' : undefined}
            className="btn-secondary relative mr-auto min-h-11 shrink-0 px-2 py-2 text-xs min-[360px]:px-3 sm:mr-0 sm:min-h-10"
          >
            <svg className="hidden min-[360px]:block" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7h4m6 0h8M3 17h8m6 0h4"/>
              <circle cx="10" cy="7" r="3" /><circle cx="14" cy="17" r="3" />
            </svg>
            Trip settings
            {pendingCount > 0 && (
              <span
                id="pending-requests"
                className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--status-warning-solid)] px-1 text-[10px] font-bold text-[var(--status-warning-solid-fg)]"
              >
                <span data-testid="invite-pending-badge">{pendingCount}</span>
                <span className="sr-only"> pending {pendingCount === 1 ? 'request' : 'requests'}</span>
              </span>
            )}
          </button>

          <AppearanceControl variant="compact" />

          <NotificationBell />

          {user && (
            <button
              onClick={() => setActiveDialog('profile')}
              className="size-11 sm:size-10 rounded-full overflow-hidden hover:opacity-85 transition-opacity flex items-center justify-center shrink-0"
              title="My Profile"
              aria-label="My Profile"
            >
              <Avatar name={user.name} avatar={user.avatar} size="sm" />
            </button>
          )}
        </div>
      </nav>
      <div className="px-4 py-3 sm:hidden">{summary}</div>

      {activeDialog === 'settings' && (
        <Modal title="Trip settings" onClose={() => setActiveDialog(null)}>
          <div className="grid gap-3">
            {onDatesChanged && (
              <TripAction
                icon="dates"
                label={trip.startDate && trip.endDate ? 'Edit trip dates' : 'Set trip dates'}
                description="Choose the first and last day of the trip."
                onClick={() => setActiveDialog('dates')}
              />
            )}
            {onTransportChanged && (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] p-3">
                <span className="shrink-0 text-[var(--accent-text)]"><TransportIcon mode={mode} /></span>
                <div className="min-w-0 flex-1">
                  <label className="block text-sm font-semibold" htmlFor="trip-transport">Default transport</label>
                  <p id="trip-transport-hint" className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Applies to every day unless you choose a different mode between two stops.
                  </p>
                  <select id="trip-transport" aria-describedby="trip-transport-hint" disabled={!!savingMode}
                    className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm"
                    value={mode} onChange={event => void saveMode(resolveTransportMode(event.target.value))}>
                    {TRANSPORT_MODES.map(option => <option key={option}>{option}</option>)}
                  </select>
                  {modeError && <p role="alert" className="mt-2 text-xs text-[var(--status-danger-fg)]">
                    Couldn’t save the default transport. Please try again.
                  </p>}
                </div>
              </div>
            )}
            {user && (
              <TripAction
                icon="copy"
                label="Copy itinerary"
                description="Create a private trip with the same days and stops."
                disabled={!!savingMode}
                onClick={() => setActiveDialog('copy')}
              />
            )}
            <TripAction
              icon="share"
              label="Share"
              description="Share a read-only preview of the itinerary."
              onClick={() => setActiveDialog('share')}
            />
            <TripAction
              icon="invite"
              label="Invite"
              description={pendingCount
                ? `Review ${pendingCount} pending ${pendingCount === 1 ? 'request' : 'requests'} and invite editors.`
                : 'Invite editors, view collaborators and review requests.'}
              onClick={() => setActiveDialog('invite')}
            />
          </div>
        </Modal>
      )}

      {activeDialog === 'dates' && onDatesChanged && <EditTripDatesModal trip={trip} items={items} onClose={() => setActiveDialog(null)} onSaved={onDatesChanged} />}

      {activeDialog === 'copy' && user && (
        <CopyItineraryModal trip={trip} isMember onClose={() => setActiveDialog(null)} />
      )}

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

      {activeDialog === 'profile' && <ProfileModal onClose={() => setActiveDialog(null)} />}
    </>
  );
}
