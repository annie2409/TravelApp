'use client';
import TripComments from '@/components/trip/TripComments';
// src/components/voting/VotingPanel.tsx
import { useRef, useState } from 'react';
import { votingApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';
import type { Suggestion } from '@/types';
import PlaceSearch from '@/components/map/PlaceSearch';
import { savedPlaceLocation } from '@/lib/placeGroups';
import { resolvePlaceFromInput, type ResolvedPlaceResult } from '@/lib/placeOptions';
import {
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
  resolveActivityTitle,
  type SelectedPlaceSnapshot,
} from '@/lib/placeParser';
import Modal from '@/components/ui/Modal';
import Avatar from '@/components/ui/Avatar';
import SavedPlacePicker from '@/components/places/SavedPlacePicker';

interface Props { tripId: string; userId: string; }

export default function VotingPanel({ tripId, userId }: Props) {
  const { suggestions, addSuggestion, updateSuggestion, deleteSuggestion } = useTripStore();
  const [showAdd, setShowAdd] = useState(false);
  const [voting, setVoting] = useState<string | null>(null);

  const handleVote = async (id: string, value: 1 | -1) => {
    if (voting) return;
    setVoting(id);
    try {
      const res = await votingApi.vote(id, value);
      updateSuggestion(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setVoting(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this suggestion?')) return;
    try {
      await votingApi.delete(id);
      deleteSuggestion(id);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="section-title">Suggestions</h2>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">Vote for places to visit together</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary min-h-11 shrink-0">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Suggest Place
        </button>
      </div>

      {suggestions.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-[var(--border)] rounded-2xl">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--bg-card)] mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
              <path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z"/>
              <path d="M7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/>
            </svg>
          </div>
          <h3 className="font-display text-lg font-medium text-[var(--text-secondary)] mb-2">No suggestions yet</h3>
          <p className="text-sm text-[var(--text-muted)] mb-5">Suggest places for the group to vote on</p>
          <button onClick={() => setShowAdd(true)} className="btn-primary min-h-11 shrink-0">Suggest a place</button>
        </div>
      ) : (
        <div className="space-y-3">
          {suggestions.map((s, i) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              rank={i + 1}
              currentUserId={userId}
              onVote={handleVote}
              onDelete={handleDelete}
              isVoting={voting === s.id}
            />
          ))}
        </div>
      )}

      {showAdd && (
        <AddSuggestionModal
          userId={userId}
          tripId={tripId}
          onClose={() => setShowAdd(false)}
          onAdd={addSuggestion}
        />
      )}
    </div>
  );
}

function SuggestionCard({ suggestion: s, rank, currentUserId, onVote, onDelete, isVoting }: {
  suggestion: Suggestion;
  rank: number;
  currentUserId: string;
  onVote: (id: string, v: 1 | -1) => void;
  onDelete: (id: string) => void;
  isVoting: boolean;
}) {
  const myVote = s.votes.find(v => v.userId === currentUserId);
  const isOwn = s.userId === currentUserId;

  const upvoters = s.votes.filter(v => v.value === 1).map(v => v.user);
  const downvoters = s.votes.filter(v => v.value === -1).map(v => v.user);

  return (
    <div className="card p-3 sm:p-4 flex items-start gap-3 hover:border-[var(--border)] transition-all animate-slide-up">
      {/* Rank */}
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 border ${
        rank === 1 ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]' :
        rank === 2 ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)] border-[var(--border)]' :
        rank === 3 ? 'bg-[var(--warm-soft)] text-[var(--warm-soft-fg)] border-[var(--warm-soft-border)]' :
        'bg-[var(--canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
      }`}>
        {rank}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{s.title}</h4>
            {s.location && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 flex items-center gap-1">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                {s.location}
              </p>
            )}
            {s.description && (
              <p className="text-xs text-[var(--text-muted)] mt-1">{s.description}</p>
            )}
          </div>
          {isOwn && (
            <button onClick={() => onDelete(s.id)} aria-label="Delete suggestion" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--status-danger-bg)] text-[var(--text-muted)] hover:text-[var(--status-danger-fg)] transition-colors">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
              </svg>
            </button>
          )}
        </div>

        <TripComments kind="suggestion" tripId={s.tripId} targetId={s.id} />

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Suggested by:</span>
            <Avatar name={s.user.name} avatar={s.user.avatar} size="xs" />
            <span className="min-w-0 truncate text-xs font-medium text-[var(--text-secondary)]">{s.user.name}</span>
          </div>

          {/* Vote buttons */}
          <div className="flex min-w-0 max-w-full items-center gap-2">
            {/* Downvote Button */}
            <button
              aria-label={`Downvote (${downvoters.length})`}
              onClick={() => onVote(s.id, -1)}
              disabled={isVoting}
              className={`flex min-h-11 min-w-11 items-center justify-center gap-2 px-2.5 py-1 rounded-xl transition-all border text-xs font-semibold ${
                myVote?.value === -1
                  ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]'
                  : 'bg-[var(--canvas)] hover:bg-[var(--status-danger-bg)] text-[var(--text-secondary)] hover:text-[var(--status-danger-fg)] border-[var(--border)]'
              }`}
            >
              <span className="text-sm font-semibold">↓</span>
              {downvoters.length > 0 && (
                <div className="flex items-center gap-1.5 border-l border-[var(--border-subtle)] pl-1.5">
                  <span className="text-[11px] font-bold">{downvoters.length}</span>
                  <div className="hidden max-w-20 -space-x-1 overflow-hidden sm:flex">
                    {downvoters.map(user => (
                      <Avatar
                        key={user.id}
                        name={user.name}
                        avatar={user.avatar}
                        size="xs"
                        className="ring-1 ring-[var(--surface)]"
                      />
                    ))}
                  </div>
                </div>
              )}
            </button>

            {/* Upvote Button */}
            <button
              aria-label={`Upvote (${upvoters.length})`}
              onClick={() => onVote(s.id, 1)}
              disabled={isVoting}
              className={`flex min-h-11 min-w-11 items-center justify-center gap-2 px-2.5 py-1 rounded-xl transition-all border text-xs font-semibold ${
                myVote?.value === 1
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--accent-primary)]'
                  : 'bg-[var(--canvas)] hover:bg-[var(--accent-soft)] text-[var(--text-secondary)] hover:text-[var(--accent-soft-fg)] border-[var(--border)]'
              }`}
            >
              {upvoters.length > 0 && (
                <div className="flex items-center gap-1.5 border-r border-[var(--border-subtle)] pr-1.5">
                  <div className="hidden max-w-20 -space-x-1 overflow-hidden sm:flex">
                    {upvoters.map(user => (
                      <Avatar
                        key={user.id}
                        name={user.name}
                        avatar={user.avatar}
                        size="xs"
                        className="ring-1 ring-[var(--surface)]"
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-bold">{upvoters.length}</span>
                </div>
              )}
              <span className="text-sm font-semibold">↑</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddSuggestionModal({ userId, tripId, onClose, onAdd }: {
  userId: string;
  tripId: string;
  onClose: () => void;
  onAdd: (s: Suggestion) => void;
}) {
  const [form, setForm] = useState({ title: '', location: '', lat: undefined as number | undefined, lng: undefined as number | undefined, placeId: '', description: '' });
  const [selectedPlace, setSelectedPlace] = useState<(SelectedPlaceSnapshot & { fromLibrary: boolean }) | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePlaceSelect = (place: ResolvedPlaceResult, fromLibrary = false) => {
    const nextLocation = place.address || place.name;
    setSelectedPlace({ name: place.name, location: nextLocation, fromLibrary });
    setError('');
    setForm(f => ({
      ...f,
      title: fromLibrary || !f.title.trim() ? place.name : f.title,
      location: nextLocation,
      lat: Number.isFinite(place.lat) ? place.lat : undefined,
      lng: Number.isFinite(place.lng) ? place.lng : undefined,
      placeId: place.placeId || '',
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() && !form.location.trim()) {
      setError('Enter a place name or a location.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const nextForm = { ...form };
      const locTrimmed = nextForm.location.trim();
      const isMapsLinkOrPlaceId =
        Boolean(locTrimmed) &&
        (isGoogleMapsUrlInput(locTrimmed) || /^ChIJ[\w-]+$/.test(locTrimmed));
      let resolvedLinkName: string | undefined;

      if (
        locTrimmed &&
        !selectedPlace?.fromLibrary &&
        (nextForm.lat == null ||
          nextForm.lng == null ||
          isMapsLinkOrPlaceId)
      ) {
        const resolved = await resolvePlaceFromInput(locTrimmed).catch(() => null);
        if (resolved) {
          if (isMapsLinkOrPlaceId) {
            resolvedLinkName = resolved.name;
            nextForm.location = resolved.address || resolved.name;
          }
          if (resolved.lat != null && resolved.lng != null) {
            nextForm.lat = resolved.lat;
            nextForm.lng = resolved.lng;
          }
          if (!nextForm.placeId && resolved.placeId) {
            nextForm.placeId = resolved.placeId;
          }
        } else if (isGoogleMapsUrlInput(locTrimmed)) {
          const parsed = parseGoogleMapsUrl(locTrimmed);
          if (parsed.name) {
            resolvedLinkName = parsed.name;
            nextForm.location = parsed.name;
          }
          if (parsed.lat != null && parsed.lng != null) {
            nextForm.lat = parsed.lat;
            nextForm.lng = parsed.lng;
          }
          if (!nextForm.placeId && parsed.googlePlaceId) {
            nextForm.placeId = parsed.googlePlaceId;
          }
        }
      }

      const finalTitle = resolveActivityTitle({
        title: nextForm.title,
        location: nextForm.location,
        selectedPlace,
        resolvedLinkName,
      });
      if (!finalTitle) {
        setError('Enter a place name or a location.');
        setLoading(false);
        return;
      }

      nextForm.title = finalTitle;
      nextForm.location = nextForm.location.trim();
      const res = await votingApi.create({ tripId, ...nextForm });
      onAdd(res.data);
      onClose();
    } catch (e) {
      console.error(e);
      setError('Could not add suggestion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Suggest a Place" onClose={onClose}>
      <fieldset disabled={loading}>
        <SavedPlacePicker userId={userId} tripId={tripId} onSelect={(place) => {
          handlePlaceSelect(savedPlaceLocation(place), true);
          reasonRef.current?.focus();
        }} />
      </fieldset>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="suggest-place-title" className="label">Name</label>
          <input
            id="suggest-place-title"
            className="input"
            placeholder="e.g. Louvre Museum"
            value={form.title}
            onChange={e => {
              setError('');
              setForm(f => ({ ...f, title: e.target.value }));
            }}
          />
        </div>
        <div>
          <label htmlFor="suggest-place-location" className="label">Location</label>
          <PlaceSearch
            id="suggest-place-location"
            label="Location"
            onSelect={handlePlaceSelect}
            value={form.location}
            onChange={v => {
              setSelectedPlace(null);
              setError('');
              setForm(f => ({
                ...f,
                location: v,
                lat: undefined,
                lng: undefined,
                placeId: '',
              }));
            }}
          />
        </div>
        <div>
          <label htmlFor="suggest-place-reason" className="label">Why visit?</label>
          <textarea id="suggest-place-reason" ref={reasonRef}
            className="input resize-none" rows={2} placeholder="Tell the group why this is worth visiting..."
            value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-[var(--status-danger-fg)]">
            {error}
          </p>
        )}
        <div className="flex gap-2 justify-end pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Adding...' : 'Add Suggestion'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
