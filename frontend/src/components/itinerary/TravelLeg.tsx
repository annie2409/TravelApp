'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { ItineraryItem } from '@/types';
import Modal from '@/components/ui/Modal';
import { TransportIcon } from './TransportIcon';
import { itineraryApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';
import { routeKey } from '@/lib/itineraryCalendar';
import { legMinutes, scheduledGap } from '@/lib/legMinutes';
import { googleMapsLoader } from '@/lib/maps';
import { mapTransportModeToGoogleTravelMode } from '@/lib/googleMapsExport';
import { calculateTravelRoute, type RouteEstimate } from '@/lib/services/routingService';
import {
  resolveTransportMode, TRANSPORT_MODES, type TransportModeName,
  CLEAR_TRANSFER, TRANSFER_KINDS, transferMinutes, transferPatch, type Transfer,
} from '@/lib/services/dayRoutePlanner';

type Props = {
  from: ItineraryItem;
  to: ItineraryItem;
  defaultMode: TransportModeName;
  estimates?: RefObject<Map<string, number>>;
};

export default function TravelLeg({ from, to, defaultMode, estimates }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<{ key: string; route: RouteEstimate }>();
  const mode = resolveTransportMode(from.transportMode, defaultMode);
  const entered = transferMinutes(from, to);
  const custom = entered != null ? from.travelKind : null;
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState('');
  const [time, setTime] = useState('');
  const patch = transferPatch(to.id, time, kind);
  const key = routeKey({ ...from, transportMode: mode }, to);
  const fallback = legMinutes(from, to, mode);
  const { lat, lng, date } = from;
  const { lat: destLat, lng: destLng } = to;
  const departure = from.endTime || from.startTime || '10:00';

  useEffect(() => {
    if (entered != null || lat == null || lng == null || destLat == null || destLng == null) return;
    const origin = { lat, lng };
    const destination = { lat: destLat, lng: destLng };
    let active = true;
    async function lookup() {
      try {
        await googleMapsLoader.load();
        if (!active) return;
        const route = await calculateTravelRoute(
          origin, destination, mode,
          date ? new Date(`${date.slice(0, 10)}T${departure}`) : undefined
        );
        if (active && !route.unavailable) {
          if (route.durationMinutes) estimates?.current.set(key, route.durationMinutes);
          setResult({ key, route });
        }
      } catch {
        // Keep the distance-based estimate when Maps fails or is offline.
      }
    }
    void lookup();
    return () => { active = false; };
  }, [entered, date, departure, destLat, destLng, estimates, key, lat, lng, mode]);

  async function save(changes: Transfer & { transportMode?: string | null }) {
    setSaving(true);
    setError(false);
    try {
      await itineraryApi.update(from.id, changes);
      const { items, updateItem } = useTripStore.getState();
      const latest = items.find(item => item.id === from.id);
      if (latest) updateItem({ ...latest, ...changes });
      setEditing(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const route = entered == null && result?.key === key ? result.route : null;
  const minutes = route?.durationMinutes ?? fallback;
  const gap = scheduledGap(from, to);
  const duration = entered != null ? entered + ' min' : minutes != null ? `≈ ${minutes} min` :
    gap != null && gap > 0 ? `${gap} min gap` : 'Time unavailable';
  const shortfall = gap != null && minutes != null ? minutes - gap : 0;
  const directions = custom ? null : route?.googleMapsUrl ?? (lat != null && lng != null && destLat != null && destLng != null
    ? `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${destLat},${destLng}&travelmode=${mapTransportModeToGoogleTravelMode(mode)}`
    : null);

  return (
    <div className="ml-[26px] flex min-h-14 flex-wrap items-center gap-x-3 border-l-2 border-dashed border-[var(--border)] py-1 pl-3 text-xs text-[var(--text-secondary)]">
      <div className="relative flex min-h-11 max-w-full items-center gap-2 rounded-lg px-1 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
        <TransportIcon mode={custom || mode} />
        <span>{custom || mode}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" strokeWidth="1.75" fill="none">
          <path d="m3 6 5 5 5-5" />
        </svg>
        <select
          aria-label={`Transport from ${from.title} to ${to.title}`}
          value={custom || (mode === from.transportMode ? mode : '')}
          disabled={saving}
          onChange={event => {
            const value = event.target.value;
            if (value === 'manual') {
              setTime(entered == null ? '' : String(entered));
              setKind(custom || '');
              setEditing(true);
              return;
            }
            void save({ ...(entered != null ? CLEAR_TRANSFER : {}), transportMode: value ? resolveTransportMode(value) : null });
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
        >
          {custom && <option value={custom} disabled>{custom}</option>}
          <option value="">Trip default ({defaultMode})</option>
          {TRANSPORT_MODES.map(option => <option key={option}>{option}</option>)}
          <option value="manual">Flight, train or custom time…</option>
        </select>
      </div>
      <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-lg text-sm tabular-nums hover:underline"
        aria-label={`Travel time from ${from.title} to ${to.title}, ${duration}`}
        disabled={saving}
        onClick={() => {
          setError(false);
          setTime(entered == null ? '' : String(entered));
          setKind(custom || '');
          setEditing(true);
        }}>
        <span>· {duration}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 16 16 4l4 4L8 20H4zM13 7l4 4" />
        </svg>
      </button>
      {editing && (
        <Modal title="Travel time" onClose={() => { if (!saving) setEditing(false); }}>
          <form className="space-y-4 text-sm text-[var(--text-primary)]" onSubmit={event => {
            event.preventDefault();
            if (patch && !saving) void save(patch);
          }}>
            <p className="break-words font-semibold">{from.title} → {to.title}</p>
            <label className="block">Transport
              <select className="input mt-1 min-h-11" value={kind} onChange={e => setKind(e.target.value)}>
                <option value="">{mode}</option>
                {TRANSFER_KINDS.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label className="block">Travel time (minutes)
              <input className="input mt-1 min-h-11" inputMode="numeric" placeholder="0–1440" value={time}
                onChange={e => setTime(e.target.value)} aria-invalid={!!time && !patch} />
            </label>
            <p className="text-xs text-[var(--text-secondary)]">Enter 0 to 1440 whole minutes. This time applies only between these two stops.</p>
            {error && <p role="alert">Couldn’t save travel time. Please try again.</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {entered != null && <button type="button" className="btn-ghost min-h-11" disabled={saving}
                onClick={() => void save(CLEAR_TRANSFER)}>Use estimate</button>}
              <button type="submit" className="btn-primary min-h-11" disabled={saving || !patch}>Save travel time</button>
            </div>
          </form>
        </Modal>
      )}
      {route?.distance && <span>{route.distance}</span>}
      {route?.summary && !route.isFallbackEstimate && mode === 'Public Transport' && <span>{route.summary}</span>}
      {gap != null && gap < 0 ? (
        <span className="text-[var(--status-warning-fg)]">Stops overlap by {-gap} min</span>
      ) : shortfall > 0 ? (
        <span className="text-[var(--status-warning-fg)]">{shortfall} min short</span>
      ) : null}
      {directions && (
        <a href={directions} target="_blank" rel="noopener noreferrer"
          aria-label={`Directions from ${from.title} to ${to.title} in Google Maps`}
          className="inline-flex min-h-9 items-center font-semibold text-[var(--accent-text)] hover:underline sm:ml-auto">
          Directions ↗
        </a>
      )}
      {error && !editing && <span role="alert" className="text-[var(--status-danger-fg)]">Could not save travel mode. Please try again.</span>}
    </div>
  );
}
