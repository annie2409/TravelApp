'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { ItineraryItem } from '@/types';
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
  const key = routeKey({ ...from, transportMode: mode }, to);
  const fallback = legMinutes(from, to, mode);
  const { lat, lng, date } = from;
  const { lat: destLat, lng: destLng } = to;
  const departure = from.endTime || from.startTime || '10:00';

  useEffect(() => {
    if (lat == null || lng == null || destLat == null || destLng == null) return;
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
  }, [date, departure, destLat, destLng, estimates, key, lat, lng, mode]);

  async function changeMode(value: string) {
    const transportMode = value ? resolveTransportMode(value) : null;
    setSaving(true);
    setError(false);
    try {
      await itineraryApi.update(from.id, { transportMode });
      const { items, updateItem } = useTripStore.getState();
      const latest = items.find(item => item.id === from.id);
      if (latest) updateItem({ ...latest, transportMode });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const route = result?.key === key ? result.route : null;
  const minutes = route?.durationMinutes ?? fallback;
  const gap = scheduledGap(from, to);
  const duration = minutes != null ? `≈ ${minutes} min` :
    gap != null && gap > 0 ? `${gap} min gap` : 'Time unavailable';
  const shortfall = gap != null && minutes != null ? minutes - gap : 0;
  const directions = route?.googleMapsUrl ?? (lat != null && lng != null && destLat != null && destLng != null
    ? `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${destLat},${destLng}&travelmode=${mapTransportModeToGoogleTravelMode(mode)}`
    : null);

  return (
    <div className="ml-[26px] flex min-h-14 flex-wrap items-center gap-x-3 border-l-2 border-dashed border-[var(--border)] py-1 pl-3 text-xs text-[var(--text-secondary)]">
      <div className="relative flex min-h-11 max-w-full items-center gap-2 rounded-lg px-1 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
        <TransportIcon mode={mode} />
        <span>{mode}</span>
        <span className="font-normal tabular-nums text-[var(--text-secondary)]">· {duration}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" strokeWidth="1.75" fill="none">
          <path d="m3 6 5 5 5-5" />
        </svg>
        <select
          aria-label={`Transport from ${from.title} to ${to.title}`}
          value={mode === from.transportMode ? mode : ''}
          disabled={saving}
          onChange={event => void changeMode(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
        >
          <option value="">Trip default ({defaultMode})</option>
          {TRANSPORT_MODES.map(option => <option key={option}>{option}</option>)}
        </select>
      </div>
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
      {error && <span role="alert" className="text-[var(--status-danger-fg)]">Could not save travel mode. Please try again.</span>}
    </div>
  );
}
