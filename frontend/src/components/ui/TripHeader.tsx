'use client';
// src/components/ui/TripHeader.tsx
import { useState } from 'react';
import { format } from 'date-fns';
import { Trip } from '@/types';
import Avatar from './Avatar';
import AppearanceControl from './AppearanceControl';
import NotificationBell from './NotificationBell';
import { useAuthStore } from '@/lib/stores/authStore';
import ProfileModal from './ProfileModal';

interface Props {
  trip: Trip;
  onBack: () => void;
}

export default function TripHeader({ trip, onBack }: Props) {
  const [copied, setCopied] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const { user } = useAuthStore();

  const copyInviteLink = async () => {
    const url = `${window.location.origin}/join/${trip.inviteCode}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--canvas)] backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-2 sm:gap-3">
          {/* Back */}
          <button
            onClick={onBack}
            aria-label="Back to trips"
            className="min-w-10 min-h-10 w-10 h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-all shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>

          {/* Logo dot */}
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />

          {/* Trip name */}
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-[var(--text-primary)] text-base truncate tracking-tight">
              {trip.name}
            </h1>
            {(trip.destination || trip.startDate) && (
              <p className="text-xs text-[var(--text-muted)] truncate">
                {trip.destination}
                {trip.destination && trip.startDate && ' · '}
                {trip.startDate && format(new Date(trip.startDate), 'MMM d')}
                {trip.startDate && trip.endDate && ' – '}
                {trip.endDate && format(new Date(trip.endDate), 'MMM d, yyyy')}
              </p>
            )}
          </div>

          {/* Members preview with hover popup */}
          <div className="relative group">
            <div className="hidden sm:flex items-center -space-x-1.5 cursor-pointer">
              {trip.members.slice(0, 5).map(m => (
                <Avatar key={m.userId} name={m.user.name} avatar={m.user.avatar} size="xs" className="ring-2 ring-[var(--bg-primary)]" />
              ))}
              {trip.members.length > 5 && (
                <div className="w-5 h-5 rounded-full bg-[var(--surface-subtle)] ring-2 ring-[var(--bg-primary)] flex items-center justify-center text-[9px] text-[var(--text-muted)] font-bold">
                  +{trip.members.length - 5}
                </div>
              )}
            </div>

            {/* Hover dropdown list of all members */}
            <div className="absolute right-0 top-full mt-1.5 hidden group-hover:block bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl p-3 w-56 z-50">
              <h5 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">Trip Members</h5>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {trip.members.map(m => (
                  <div key={m.id} className="flex items-center gap-2">
                    <Avatar name={m.user.name} avatar={m.user.avatar} size="xs" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{m.user.name}</p>
                      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-tight font-medium">{m.role.toLowerCase()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Invite */}
          <button
            onClick={copyInviteLink}
            aria-label={copied ? 'Invite link copied' : 'Copy invite link'}
            className={`btn-ghost text-xs min-h-10 min-w-10 px-2.5 sm:px-3 py-2 transition-all shrink-0 ${
              copied ? '!bg-[var(--status-success-bg)] !text-[var(--status-success-fg)] border border-[var(--status-success-border)]' : ''
            }`}
          >
            {copied ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Copied!
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>
                </svg>
                <span className="hidden sm:inline">Invite</span>
              </>
            )}
          </button>

          <AppearanceControl variant="compact" />

          <NotificationBell />

          {user && (
            <button
              onClick={() => setShowProfile(true)}
              className="min-w-10 min-h-10 w-10 h-10 rounded-full overflow-hidden hover:opacity-85 transition-opacity flex items-center justify-center shrink-0"
              title="My Profile"
              aria-label="My Profile"
            >
              <Avatar name={user.name} avatar={user.avatar} size="sm" />
            </button>
          )}
        </div>
      </nav>

      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </>
  );
}
