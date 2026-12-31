import {
  buildHaversineMatrix,
  planDayRoute,
  resolveTransportMode,
  timeToMinutes,
  weekdayKeyFromDate,
  windowsForWeekday,
  type DayStop,
  type OpeningWindow,
  type TransportModeName,
} from './dayRoutePlanner.ts';

export type SequenceEntry = { id: string; dayIndex: number; order: number };

type Activity = SequenceEntry & {
  title: string;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  category?: string | null;
  transportMode?: string | null;
};

type SavedPlace = {
  id: string;
  googlePlaceId?: string | null;
  lat?: number | null;
  lng?: number | null;
  openingHours?: { weekday: string; open: string; close: string }[] | null;
};

type Located = Activity & { lat: number; lng: number };
type LookupHours = (id: string, weekday: number) => Promise<OpeningWindow[] | undefined>;

export type SequenceOptions = {
  tripStartDate?: string | null;
  places: SavedPlace[];
  dayMode: (day: number) => string | null;
  tripMode: string | null;
  lookupHours?: LookupHours;
  travelMatrix?: (stops: DayStop[], mode: TransportModeName, departure: Date | null) =>
    Promise<{ matrix: number[][]; usedEstimate: boolean }>;
};

function located(item: Activity): item is Located {
  return Number.isFinite(item.lat) && Number.isFinite(item.lng);
}

export function sequenceDays(items: Activity[], filter: number | 'all' = 'all') {
  const days = new Map<number, Activity[]>();
  for (const item of items) {
    if (filter !== 'all' && item.dayIndex !== filter) continue;
    const day = days.get(item.dayIndex) ?? [];
    day.push(item);
    days.set(item.dayIndex, day);
  }
  return [...days.values()].filter(day => day.filter(located).length >= 2);
}

function visitDate(day: Activity[], tripStart?: string | null) {
  // Read calendar dates as local dates so UTC offsets cannot change the weekday.
  const date = tripStart || day.find(item => item.date)?.date;
  if (!date) return null;
  const result = new Date(date.slice(0, 10) + 'T09:00:00');
  if (!Number.isFinite(result.getTime())) return null;
  if (tripStart) result.setDate(result.getDate() + day[0].dayIndex);
  return result;
}

export async function visitWindows(
  item: Located, date: Date | null, places: SavedPlace[], lookup?: LookupHours
): Promise<OpeningWindow[] | undefined> {
  if (!date) return undefined;
  const match = places.find(p => item.placeId && (p.googlePlaceId === item.placeId || p.id === item.placeId))
    ?? places.find(p => p.lat != null && p.lng != null &&
      Math.abs(p.lat - item.lat) < 1e-5 && Math.abs(p.lng - item.lng) < 1e-5);
  if (match?.openingHours?.length) {
    return windowsForWeekday(match.openingHours, weekdayKeyFromDate(date));
  }
  const id = match?.googlePlaceId || item.placeId;
  return id && id !== match?.id ? lookup?.(id, date.getDay()) : undefined;
}

export function visitDuration(item: Pick<Activity, 'category' | 'startTime' | 'endTime'>) {
  const start = timeToMinutes(item.startTime);
  const end = timeToMinutes(item.endTime);
  if (start != null && end != null && end > start) return end - start;
  if (item.category === 'Food') return 75;
  return item.category === 'Hotel' ? 30 : 60;
}

/** Only apply the order. Saved times are appointments, never fields to rewrite. */
export async function planSmartSequence(days: Activity[][], options: SequenceOptions) {
  const updates: SequenceEntry[] = [];
  const undo: SequenceEntry[] = [];
  const skipped: string[] = [];
  const modes = new Set<TransportModeName>();
  let missingHours = 0;
  let estimated = false;
  let travel = 0;
  let plannedDays = 0;

  for (const day of days) {
    const ordered = [...day].sort((a, b) => a.order - b.order);
    const mapped = ordered.filter(located);
    const dayIndex = ordered[0].dayIndex;
    const starts = mapped.map(item => timeToMinutes(item.startTime));
    const dayStartMin = Math.min(9 * 60, ...starts.map(start => start ?? 9 * 60));
    const dayEndMin = Math.max(21 * 60, ...mapped.map((item, i) => (starts[i] ?? 0) + visitDuration(item)));
    // Reject overfull days before fetching routes or considering permutations.
    if (mapped.reduce((sum, item) => sum + visitDuration(item), 0) > dayEndMin - dayStartMin) {
      skipped.push(`Day ${dayIndex + 1} unchanged. The visits exceed the available time.`);
      continue;
    }
    const date = visitDate(day, options.tripStartDate);
    const mode = resolveTransportMode(options.dayMode(dayIndex), resolveTransportMode(options.tripMode));
    const stops = await Promise.all(mapped.map(async (item, i): Promise<DayStop> => {
      const windows = await visitWindows(item, date, options.places, options.lookupHours);
      return {
        id: item.id, title: item.title, lat: item.lat, lng: item.lng,
        fixedStartMin: starts[i] ?? undefined,
        dwellMinutes: visitDuration(item),
        outboundMode: resolveTransportMode(item.transportMode, mode),
        windows, hoursKnown: windows !== undefined,
      };
    }));
    const closed = stops.find(stop => stop.hoursKnown && !stop.windows?.length);
    if (closed) {
      skipped.push(`Day ${dayIndex + 1} unchanged. ${closed.title} is closed that day.`);
      continue;
    }
    const { matrix, usedEstimate } = options.travelMatrix
      ? await options.travelMatrix(stops, mode, date)
      : { matrix: buildHaversineMatrix(stops, mode), usedEstimate: true };
    const plan = planDayRoute(stops, {
      transportMode: mode, travelMinutes: matrix,
      dayStartMin, dayEndMin,
    });
    if (!plan.feasible) {
      const conflict = plan.stops.find(s => s.hoursViolation);
      const reason = conflict
        ? `Check the visit time and opening hours for ${conflict.title}.`
        : 'The visits and travel exceed the day’s available time.';
      skipped.push(`Day ${dayIndex + 1} unchanged. ${reason}`);
      continue;
    }
    plannedDays++;
    travel += plan.totalTravelMin;
    for (const stop of stops) {
      if (stop.id !== plan.stops.at(-1)?.id) modes.add(stop.outboundMode ?? mode);
    }
    estimated ||= usedEstimate;
    missingHours += stops.filter(s => !s.hoursKnown).length;
    if (mapped.every((item, i) => item.id === plan.stops[i].id)) continue;

    // Reuse the original slots, including gaps for activities without pins.
    // Tied order values need distinct ranks to make the result persist.
    const tied = new Set(ordered.map(item => item.order)).size !== ordered.length;
    let index = 0;
    ordered.forEach((slot, i) => {
      const id = located(slot) ? plan.stops[index++].id : slot.id;
      const order = tied ? i : slot.order;
      updates.push({ id, dayIndex, order });
      undo.push({ id: slot.id, dayIndex, order: slot.order });
    });
  }

  const messages = [];
  if (plannedDays) {
    messages.push(updates.length ? 'Stop order saved.' : 'Kept the current order.');
    const transport = modes.size === 1 ? [...modes][0] : 'Mixed transport';
    messages.push(`${transport} · about ${travel} min${estimated ? ' using distance estimates' : ''}.`);
    if (missingHours) messages.push(`Hours unavailable for ${missingHours} ${missingHours === 1 ? 'stop' : 'stops'}.`);
  }
  return { updates, undo, message: [...messages, ...skipped].join(' ') };
}
