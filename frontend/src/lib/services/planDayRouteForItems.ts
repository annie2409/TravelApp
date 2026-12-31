import { placesApi } from '@/lib/api';
import type { ItineraryItem, Place } from '@/types';
import { addDays } from 'date-fns';
import {
  planDayRoute,
  resolveTransportMode,
  routeModeLabel,
  windowsFromGooglePeriods,
  minutesToTime,
  type DayStop,
  type DayRoutePlan,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/services/dayRoutePlanner';
import { visitDuration, visitWindows } from './smartSequence';
import { buildTravelMatrix } from '@/lib/services/dayRouteMatrix';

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
  modeLabel: string;
  skippedWithoutCoords: ItineraryItem[];
  matrixNotes: string[];
}

export async function planDayRouteForItems(args: {
  dayIndex: number;
  tripStartDate: Date;
  items: ItineraryItem[];
  defaultMode?: TransportModeName;
}): Promise<PlanDayForItemsResult> {
  const dayItems = args.items
    .filter((i) => i.dayIndex === args.dayIndex)
    .sort((a, b) => a.order - b.order);

  const withCoords = dayItems.filter(
    (i): i is ItineraryItem & { lat: number; lng: number } => Number.isFinite(i.lat) && Number.isFinite(i.lng)
  );
  const skippedWithoutCoords = dayItems.filter((i) => !Number.isFinite(i.lat) || !Number.isFinite(i.lng));
  const mode = args.defaultMode ?? DEFAULT_TRANSPORT_MODE;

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
      travelMinutes: item.travelMinutes, travelToId: item.travelToId, travelKind: item.travelKind,
      outboundMode: resolveTransportMode(item.transportMode, mode),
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
      `Stops without coordinates will follow the planned route (${skippedWithoutCoords.length}).`,
    ];
  }

  return {
    plan,
    modeLabel: routeModeLabel(stops, plan),
    skippedWithoutCoords,
    matrixNotes: matrixResult.notes,
  };
}

/** Applying a schedule must not turn the inherited trip mode into a saved leg override. */
export function planToItemUpdates(
  plan: DayRoutePlan,
  dayIndex: number,
  skipped: ItineraryItem[]
) {
  const reorder = [...plan.stops, ...skipped].map(({ id }, order) => ({ id, order, dayIndex }));
  const times = plan.stops.map(s => ({
    id: s.id,
    startTime: minutesToTime(s.startMin),
    endTime: minutesToTime(s.endMin),
  }));
  return { reorder, times };
}

export { DEFAULT_TRANSPORT_MODE };
