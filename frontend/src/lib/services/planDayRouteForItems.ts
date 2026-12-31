import type { ItineraryItem } from '@/types';
import {
  planDayRoute,
  routeModeLabel,
  minutesToTime,
  type DayRoutePlan,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/services/dayRoutePlanner';
import { calendarConflict, calendarStops, type RouteHoursOptions } from './smartSequence';
import { buildTravelMatrix } from '@/lib/services/dayRouteMatrix';

export interface PlanDayForItemsResult {
  plan: DayRoutePlan;
  conflict?: string;
  modeLabel: string;
  skippedWithoutCoords: ItineraryItem[];
  matrixNotes: string[];
}

export async function planDayRouteForItems(args: RouteHoursOptions & {
  dayIndex: number;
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

  const { date, stops, notices } = await calendarStops(withCoords, mode, args);
  const departure = date ?? new Date();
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
  plan.warnings.unshift(...notices);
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
    conflict: calendarConflict(plan, notices),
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
