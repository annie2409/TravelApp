import { placesApi } from '@/lib/api';
import type { ItineraryItem, Place } from '@/types';
import { addDays } from 'date-fns';
import {
  planDayRoute,
  pickPreferredMode,
  windowsFromGooglePeriods,
  minutesToTime,
  type DayStop,
  type DayRoutePlan,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/services/dayRoutePlanner';
import { visitDuration, visitWindows } from './smartSequence';
import { buildTravelMatrix } from '@/lib/services/dayRouteMatrix';

const TRIP_DEFAULT_KEY = (tripId: string) => `wandersync:trip:${tripId}:defaultTransportMode`;
const DAY_OVERRIDE_KEY = (tripId: string, dayIndex: number) =>
  `wandersync:trip:${tripId}:day:${dayIndex}:transportMode`;

export function readTripDefaultMode(tripId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TRIP_DEFAULT_KEY(tripId));
  } catch {
    return null;
  }
}

export function writeTripDefaultMode(tripId: string, mode: TransportModeName): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TRIP_DEFAULT_KEY(tripId), mode);
  } catch {
    /* ignore */
  }
}

export function readDayModeOverride(tripId: string, dayIndex: number): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(DAY_OVERRIDE_KEY(tripId, dayIndex));
  } catch {
    return null;
  }
}

export function writeDayModeOverride(
  tripId: string,
  dayIndex: number,
  mode: TransportModeName
): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(DAY_OVERRIDE_KEY(tripId, dayIndex), mode);
  } catch {
    /* ignore */
  }
}

export async function fetchGoogleWindows(placeId: string, dayOfWeek: number) {
  if (typeof window === 'undefined' || !window.google?.maps?.places) return undefined;
  return new Promise<ReturnType<typeof windowsFromGooglePeriods> | undefined>((resolve) => {
    const timeout = setTimeout(() => resolve(undefined), 5000);
    try {
      const service = new google.maps.places.PlacesService(document.createElement('div'));
      service.getDetails({ placeId, fields: ['opening_hours'] }, (place, status) => {
        clearTimeout(timeout);
        const periods = place?.opening_hours?.periods;
        resolve(status === 'OK' && periods?.length
          ? windowsFromGooglePeriods(periods, dayOfWeek) : undefined);
      });
    } catch {
      clearTimeout(timeout);
      resolve(undefined);
    }
  });
}

export interface PlanDayForItemsResult {
  plan: DayRoutePlan;
  mode: TransportModeName;
  skippedWithoutCoords: ItineraryItem[];
  matrixNotes: string[];
}

export async function planDayRouteForItems(args: {
  tripId: string;
  dayIndex: number;
  tripStartDate: Date;
  items: ItineraryItem[];
  modeOverride?: TransportModeName | null;
}): Promise<PlanDayForItemsResult> {
  const dayItems = args.items
    .filter((i) => i.dayIndex === args.dayIndex)
    .sort((a, b) => a.order - b.order);

  const withCoords = dayItems.filter(
    (i): i is ItineraryItem & { lat: number; lng: number } => Number.isFinite(i.lat) && Number.isFinite(i.lng)
  );
  const skippedWithoutCoords = dayItems.filter((i) => !Number.isFinite(i.lat) || !Number.isFinite(i.lng));

  const mode = pickPreferredMode({
    dayOverride: args.modeOverride ?? readDayModeOverride(args.tripId, args.dayIndex),
    tripDefault: readTripDefaultMode(args.tripId),
    itemModes: withCoords.map((i) => i.transportMode),
  });

  const dayDate = addDays(args.tripStartDate, args.dayIndex);

  let places: Place[] = [];
  try {
    const { data } = await placesApi.list();
    places = data;
  } catch {
    places = [];
  }

  const stops: DayStop[] = [];
  for (const item of withCoords) {
    const windows = await visitWindows(item, dayDate, places, fetchGoogleWindows);
    stops.push({
      id: item.id,
      title: item.title,
      lat: item.lat,
      lng: item.lng,
      dwellMinutes: visitDuration(item),
      windows,
      hoursKnown: windows !== undefined,
    });
  }

  const departure = new Date(dayDate);
  departure.setHours(9, 0, 0, 0);
  if (departure.getTime() < Date.now()) {
    departure.setTime(Date.now() + 60_000);
  }

  const matrixResult = await buildTravelMatrix(stops, mode, departure);
  const plan = planDayRoute(stops, {
    travelMinutes: matrixResult.matrix,
    transportMode: mode,
    dayStartMin: 9 * 60,
    dayEndMin: 21 * 60,
  });
  plan.usedEstimateMatrix = matrixResult.usedEstimate;
  if (matrixResult.notes.length) {
    plan.warnings = [...new Set([...plan.warnings, ...matrixResult.notes])];
  }
  if (skippedWithoutCoords.length) {
    plan.warnings = [
      ...plan.warnings,
      `${skippedWithoutCoords.length} stop(s) without coordinates were left in place.`,
    ];
  }

  return {
    plan,
    mode,
    skippedWithoutCoords,
    matrixNotes: matrixResult.notes,
  };
}

export function planToItemUpdates(
  plan: DayRoutePlan,
  dayIndex: number,
  mode: TransportModeName,
  skipped: ItineraryItem[]
): {
  reorder: { id: string; order: number; dayIndex: number }[];
  times: { id: string; startTime: string; endTime: string; transportMode: TransportModeName }[];
} {
  const reorder: { id: string; order: number; dayIndex: number }[] = [];
  const times: {
    id: string;
    startTime: string;
    endTime: string;
    transportMode: TransportModeName;
  }[] = [];

  plan.stops.forEach((s, idx) => {
    reorder.push({ id: s.id, order: idx, dayIndex });
    times.push({
      id: s.id,
      startTime: minutesToTime(s.startMin),
      endTime: minutesToTime(s.endMin),
      transportMode: mode,
    });
  });

  // Keep unscoped items after planned ones, stable order
  skipped.forEach((item, i) => {
    reorder.push({ id: item.id, order: plan.stops.length + i, dayIndex });
  });

  return { reorder, times };
}

export { DEFAULT_TRANSPORT_MODE };
