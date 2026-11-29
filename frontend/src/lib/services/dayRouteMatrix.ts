// Builds a travel-time matrix for day planning using Directions (preferred)
// with mode fallbacks, then haversine estimates.

import { calculateTravelRoute } from '@/lib/services/routingService';
import {
  buildHaversineMatrix,
  estimateTravelMinutes,
  type DayStop,
  type TransportModeName,
  TRANSPORT_MODES,
} from '@/lib/services/dayRoutePlanner';

export interface MatrixResult {
  matrix: number[][];
  usedEstimate: boolean;
  modeUsed: TransportModeName;
  notes: string[];
}

const FALLBACK_ORDER: TransportModeName[] = [
  'Walking',
  'Driving',
  'Public Transport',
  'Cycling',
  'Taxi / Ride Share',
];

function fallbackModes(preferred: TransportModeName): TransportModeName[] {
  const rest = FALLBACK_ORDER.filter((m) => m !== preferred);
  return [preferred, ...rest];
}

async function legMinutes(
  a: DayStop,
  b: DayStop,
  mode: TransportModeName,
  departure: Date | null
): Promise<{ minutes: number | null; unavailable: boolean }> {
  try {
    const route = await calculateTravelRoute(
      { lat: a.lat, lng: a.lng },
      { lat: b.lat, lng: b.lng },
      mode,
      departure
    );
    if (!route.unavailable && route.durationMinutes != null) {
      return { minutes: route.durationMinutes, unavailable: false };
    }
    return { minutes: null, unavailable: true };
  } catch {
    return { minutes: null, unavailable: true };
  }
}

/**
 * For each OD pair: try preferred mode, then Walking, then shortest of remaining.
 * If Google Maps is unavailable, fill the whole matrix with haversine estimates.
 */
export async function buildTravelMatrix(
  stops: DayStop[],
  preferred: TransportModeName,
  departureTime?: Date | null
): Promise<MatrixResult> {
  const n = stops.length;
  const notes: string[] = [];
  const mapsReady =
    typeof window !== 'undefined' &&
    Boolean(window.google?.maps?.DirectionsService);

  if (!mapsReady || n === 0) {
    notes.push('Using walking-distance estimates (Maps Directions unavailable).');
    return {
      matrix: buildHaversineMatrix(stops, preferred),
      usedEstimate: true,
      modeUsed: preferred,
      notes,
    };
  }

  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  let anyEstimate = false;
  const modes = fallbackModes(preferred);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;

      let chosen: number | null = null;

      // 1) Preferred mode
      const primary = await legMinutes(stops[i], stops[j], preferred, departureTime ?? null);
      if (primary.minutes != null) {
        chosen = primary.minutes;
      } else {
        // 2) Walking fallback
        if (preferred !== 'Walking') {
          const walk = await legMinutes(stops[i], stops[j], 'Walking', departureTime ?? null);
          if (walk.minutes != null) chosen = walk.minutes;
        }
        // 3) Shortest of remaining modes
        if (chosen == null) {
          const candidates: number[] = [];
          for (const mode of modes) {
            if (mode === preferred || mode === 'Walking') continue;
            const r = await legMinutes(stops[i], stops[j], mode, departureTime ?? null);
            if (r.minutes != null) candidates.push(r.minutes);
          }
          if (candidates.length) chosen = Math.min(...candidates);
        }
      }

      if (chosen == null) {
        chosen = estimateTravelMinutes(stops[i], stops[j], preferred);
        anyEstimate = true;
      }
      matrix[i][j] = chosen;
    }
  }

  if (anyEstimate) {
    notes.push('Some legs used distance estimates after Directions failures.');
  }

  return {
    matrix,
    usedEstimate: anyEstimate,
    modeUsed: preferred,
    notes,
  };
}

export function isTransportMode(value: string): value is TransportModeName {
  return (TRANSPORT_MODES as string[]).includes(value);
}
