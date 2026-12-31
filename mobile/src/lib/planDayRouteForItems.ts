import { visitDuration } from './smartSequence.ts';
import type { ItineraryItem } from '@/types/itinerary';
import {
  planDayRoute,
  resolveTransportMode,
  routeModeLabel,
  buildHaversineMatrix,
  minutesToTime,
  type DayStop,
  type DayRoutePlan,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from './dayRoutePlanner.ts';

export function planDayRouteForItems(args: {
  dayIndex: number;
  items: ItineraryItem[];
  defaultMode?: TransportModeName;
}): {
  plan: DayRoutePlan;
  modeLabel: string;
  skippedWithoutCoords: ItineraryItem[];
} {
  const dayItems = args.items
    .filter((i) => i.dayIndex === args.dayIndex)
    .sort((a, b) => a.order - b.order);

  const withCoords = dayItems.filter(
    (i): i is ItineraryItem & { lat: number; lng: number } => Number.isFinite(i.lat) && Number.isFinite(i.lng)
  );
  const skippedWithoutCoords = dayItems.filter((i) => !Number.isFinite(i.lat) || !Number.isFinite(i.lng));
  const mode = args.defaultMode ?? DEFAULT_TRANSPORT_MODE;

  const stops: DayStop[] = withCoords.map((item) => ({
    id: item.id,
    title: item.title,
    lat: item.lat,
    lng: item.lng,
    dwellMinutes: visitDuration(item),
    travelMinutes: item.travelMinutes, travelToId: item.travelToId, travelKind: item.travelKind,
    outboundMode: resolveTransportMode(item.transportMode, mode),
    windows: [],
    hoursKnown: false,
  }));

  const matrix = buildHaversineMatrix(stops, mode);
  const plan = planDayRoute(stops, {
    travelMinutes: matrix,
    transportMode: mode,
  });
  plan.usedEstimateMatrix = true;
  plan.warnings = [
    ...plan.warnings,
    'Travel times are estimated from distance.',
  ];
  if (skippedWithoutCoords.length) {
    plan.warnings.push(
      `Stops without coordinates will follow the planned route (${skippedWithoutCoords.length}).`
    );
  }

  return { plan, modeLabel: routeModeLabel(stops, plan), skippedWithoutCoords };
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
export type { TransportModeName };
