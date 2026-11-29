import type { ItineraryItem } from '@/types/itinerary';
import {
  planDayRoute,
  pickPreferredMode,
  buildHaversineMatrix,
  minutesToTime,
  type DayStop,
  type DayRoutePlan,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/dayRoutePlanner';

const TRIP_DEFAULT_KEY = (tripId: string) => `wandersync:trip:${tripId}:defaultTransportMode`;
const DAY_OVERRIDE_KEY = (tripId: string, dayIndex: number) =>
  `wandersync:trip:${tripId}:day:${dayIndex}:transportMode`;

let memoryStore: Record<string, string> = {};

function readKey(key: string): string | null {
  try {
    // AsyncStorage would be ideal; sync memory + optional global for tests.
    if (typeof globalThis !== 'undefined' && (globalThis as { localStorage?: Storage }).localStorage) {
      return (globalThis as { localStorage: Storage }).localStorage.getItem(key);
    }
  } catch {
    /* ignore */
  }
  return memoryStore[key] ?? null;
}

function writeKey(key: string, value: string): void {
  memoryStore[key] = value;
  try {
    if (typeof globalThis !== 'undefined' && (globalThis as { localStorage?: Storage }).localStorage) {
      (globalThis as { localStorage: Storage }).localStorage.setItem(key, value);
    }
  } catch {
    /* ignore */
  }
}

export function readTripDefaultMode(tripId: string): string | null {
  return readKey(TRIP_DEFAULT_KEY(tripId));
}

export function writeTripDefaultMode(tripId: string, mode: TransportModeName): void {
  writeKey(TRIP_DEFAULT_KEY(tripId), mode);
}

export function readDayModeOverride(tripId: string, dayIndex: number): string | null {
  return readKey(DAY_OVERRIDE_KEY(tripId, dayIndex));
}

export function writeDayModeOverride(
  tripId: string,
  dayIndex: number,
  mode: TransportModeName
): void {
  writeKey(DAY_OVERRIDE_KEY(tripId, dayIndex), mode);
}

function dwellFromItem(item: ItineraryItem): number {
  if (item.startTime && item.endTime) {
    const [sh, sm] = item.startTime.split(':').map(Number);
    const [eh, em] = item.endTime.split(':').map(Number);
    const mins = eh * 60 + em - (sh * 60 + sm);
    if (mins >= 15 && mins <= 8 * 60) return mins;
  }
  if (item.category === 'Food') return 75;
  return 60;
}

export function planDayRouteForItems(args: {
  tripId: string;
  dayIndex: number;
  items: ItineraryItem[];
  modeOverride?: TransportModeName | null;
}): {
  plan: DayRoutePlan;
  mode: TransportModeName;
  skippedWithoutCoords: ItineraryItem[];
} {
  const dayItems = args.items
    .filter((i) => i.dayIndex === args.dayIndex)
    .sort((a, b) => a.order - b.order);

  const withCoords = dayItems.filter(
    (i) => i.lat != null && i.lng != null && !Number.isNaN(i.lat) && !Number.isNaN(i.lng)
  );
  const skippedWithoutCoords = dayItems.filter((i) => !withCoords.includes(i));

  const mode = pickPreferredMode({
    dayOverride: args.modeOverride ?? readDayModeOverride(args.tripId, args.dayIndex),
    tripDefault: readTripDefaultMode(args.tripId),
    itemModes: withCoords.map((i) => i.transportMode),
  });

  const stops: DayStop[] = withCoords.map((item) => ({
    id: item.id,
    title: item.title,
    lat: item.lat as number,
    lng: item.lng as number,
    dwellMinutes: dwellFromItem(item),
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
    'Mobile uses distance estimates (no Directions matrix yet).',
  ];
  if (skippedWithoutCoords.length) {
    plan.warnings.push(
      `${skippedWithoutCoords.length} stop(s) without coordinates were left in place.`
    );
  }

  return { plan, mode, skippedWithoutCoords };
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
  const reorder = plan.stops.map((s, idx) => ({
    id: s.id,
    order: idx,
    dayIndex,
  }));
  skipped.forEach((item, i) => {
    reorder.push({ id: item.id, order: plan.stops.length + i, dayIndex });
  });
  const times = plan.stops.map((s) => ({
    id: s.id,
    startTime: minutesToTime(s.startMin),
    endTime: minutesToTime(s.endMin),
    transportMode: mode,
  }));
  return { reorder, times };
}

export { DEFAULT_TRANSPORT_MODE };
export type { TransportModeName };
