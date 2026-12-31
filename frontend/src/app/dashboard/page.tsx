'use client';
// src/app/dashboard/page.tsx
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import BrandMark from '@/components/brand/BrandMark';
import { format } from 'date-fns';
import { tripsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores/authStore';
import { Trip } from '@/types';
import CreateTripModal from '@/components/ui/CreateTripModal';
import JoinTripModal from '@/components/ui/JoinTripModal';
import NotificationBell from '@/components/ui/NotificationBell';
import AppearanceControl from '@/components/ui/AppearanceControl';
import Avatar from '@/components/ui/Avatar';
import TripActivityBadge from '@/components/trip/TripActivityBadge';
import ProfileModal from '@/components/ui/ProfileModal';

export default function DashboardPage() {
  const router = useRouter();
  const { user, clearAuth, hydrate, isLoading } = useAuthStore();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { hydrate(); }, []);

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading]);

  useEffect(() => {
    if (user) fetchTrips();
  }, [user]);

  const fetchTrips = async () => {
    try {
      const res = await tripsApi.list();
      setTrips(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTrip = async (id: string) => {
    if (!confirm('Are you sure you want to delete this trip? This will permanently delete all itinerary items, messages, and suggestions.')) return;
    try {
      await tripsApi.delete(id);
      setTrips(prev => prev.filter(t => t.id !== id));
    } catch (e) {
      console.error('Failed to delete trip:', e);
      alert('Failed to delete trip. Only the trip owner can delete it.');
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)]">
      {/* Nav */}
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--canvas)] backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandMark />
            <span className="sr-only min-[400px]:not-sr-only font-display font-semibold text-[var(--accent-text)] tracking-tight">WanderSync</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => router.push('/places')}
              className="btn-ghost text-sm min-h-11 sm:min-h-10 px-2 sm:px-3"
            >
              Places
            </button>
            <AppearanceControl variant="compact" />
            <NotificationBell />
            <button
              onClick={() => setShowProfile(true)}
              aria-label={`My Profile, ${user.name}`}
              className="flex min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 justify-center items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Avatar name={user.name} avatar={user.avatar} size="sm" />
              <span className="hidden sm:inline-block max-w-28 truncate">{user.name}</span>
            </button>
            <button onClick={clearAuth} className="btn-ghost hidden sm:inline-flex text-xs min-h-10 px-3 whitespace-nowrap">
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-6 sm:py-10">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-8">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
              Your Trips
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {trips.length} {trips.length === 1 ? 'trip' : 'trips'} planned
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex gap-2">
            <button onClick={() => setShowJoin(true)} className="btn-secondary min-h-11">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
              </svg>
              Join
            </button>
            <button onClick={() => setShowCreate(true)} className="btn-primary min-h-11">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 5v14M5 12h14"/>
              </svg>
              New Trip
            </button>
          </div>
        </div>

        {/* Trips grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1,2,3].map(i => (
              <div key={i} className="card h-48 animate-pulse bg-[var(--bg-card)]" />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="text-center py-24">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--bg-card)] border border-[var(--border)] mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
                <path d="M3 12a9 9 0 1018 0 9 9 0 00-18 0zM12 8v4l3 3"/>
              </svg>
            </div>
            <h3 className="font-display text-lg font-medium text-[var(--text-secondary)] mb-2">No trips yet</h3>
            <p className="text-sm text-[var(--text-muted)] mb-6">Create your first trip or join one with an invite link</p>
            <button onClick={() => setShowCreate(true)} className="btn-primary">
              Plan your first trip
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trips.map((trip, i) => (
              <TripCard
                key={trip.id}
                trip={trip}
                index={i}
                onClick={() => router.push(`/trip/${trip.id}`)}
                onDelete={() => handleDeleteTrip(trip.id)}
                isOwner={trip.ownerId === user.id}
              />
            ))}
          </div>
        )}
      </main>

      {showCreate && (
        <CreateTripModal
          onClose={() => setShowCreate(false)}
          onCreate={(trip) => { setTrips(t => [trip, ...t]); setShowCreate(false); }}
        />
      )}
      {showJoin && (
        <JoinTripModal
          onClose={() => setShowJoin(false)}
          onJoined={(tripId) => { router.push(`/trip/${tripId}`); }}
        />
      )}
      {showProfile && (
        <ProfileModal onClose={() => setShowProfile(false)} onSignOut={clearAuth} />
      )}
    </div>
  );
}

function TripCard({
  trip,
  index,
  onClick,
  onDelete,
  isOwner,
}: {
  trip: Trip;
  index: number;
  onClick: () => void;
  onDelete: () => void;
  isOwner: boolean;
}) {
  const colors = ['from-[#2F5D56]/70', 'from-[#8F5E0A]/60', 'from-[#1E56A0]/60', 'from-[#1F6A47]/60', 'from-[#9D2B63]/60'];
  const color = colors[index % colors.length];

  return (
    // Card must not be a <button>: the owner delete control is itself a button
    // (nested interactive content causes React hydration warnings).
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="card text-left hover:border-[var(--border)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md group overflow-hidden cursor-pointer"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className={`h-2 bg-gradient-to-r ${color} to-transparent`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="min-w-0 font-display font-semibold text-[var(--text-primary)] text-lg leading-tight group-hover:text-[var(--accent-text)] transition-colors truncate">
            {trip.name}
          </h3>
          <div className="flex items-center gap-2 flex-shrink-0">
            <TripActivityBadge tripId={trip.id} />
            {isOwner && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] rounded-md transition-colors"
                title="Delete Trip"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v6M14 11v6"/>
                </svg>
              </button>
            )}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              className="text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors flex-shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <path d="M7 17L17 7M7 7h10v10"/>
            </svg>
          </div>
        </div>

        {trip.destination && (
          <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] mb-3">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
            </svg>
            <span className="min-w-0 [overflow-wrap:anywhere]">{trip.destination}</span>
          </div>
        )}

        {(trip.startDate || trip.endDate) && (
          <div className="text-xs text-[var(--text-muted)] mb-3">
            {trip.startDate && format(new Date(trip.startDate), 'MMM d')}
            {trip.startDate && trip.endDate && ' – '}
            {trip.endDate && format(new Date(trip.endDate), 'MMM d, yyyy')}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center justify-between mt-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex -space-x-2">
            {trip.members.slice(0, 4).map(m => (
              <Avatar key={m.userId} name={m.user.name} avatar={m.user.avatar} size="xs" className="ring-2 ring-[var(--surface)]" />
            ))}
            {trip.members.length > 4 && (
              <div className="w-6 h-6 rounded-full bg-[var(--surface-subtle)] ring-2 ring-[var(--surface)] flex items-center justify-center text-[10px] font-semibold text-[var(--text-secondary)]">
                +{trip.members.length - 4}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            {trip._count && (
              <>
                <span>{trip._count.itineraryItems} activities</span>
                <span>{trip._count.messages} msgs</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
