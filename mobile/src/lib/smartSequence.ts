import { googleVenueId, hoursOnDate, MAX_HOURS_LOOKUPS, type HoursBatch } from './placeHours.ts';
import {
  buildHaversineMatrix,
  planDayRoute,
  resolveTransportMode,
  routeModeLabel,
  timeToMinutes,
  weekdayKeyFromDate,
  windowsForWeekday,
  type DayRoutePlan,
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
  travelToId?: string | null;
  travelMinutes?: number | null;
  travelKind?: string | null;
};

type SavedPlace = {
  id: string;
  googlePlaceId?: string | null;
  lat?: number | null;
  lng?: number | null;
  openingHours?: { weekday: string; open: string; close: string }[] | null;
};

type Located = Activity & { lat: number; lng: number };

export type SequenceOptions = {
  tripStartDate?: string | null;
  places: SavedPlace[];
  tripMode: string | null;
  loadHours?: (ids: string[]) => Promise<HoursBatch | undefined>;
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

function hoursSource(item: Located, date: Date | null, places: SavedPlace[]): {
  windows?: OpeningWindow[]; id?: string;
} {
  if (!date) return {};
  const match = places.find(p => item.placeId && (p.googlePlaceId === item.placeId || p.id === item.placeId))
    ?? places.find(p => (!item.placeId || !p.googlePlaceId) && p.lat != null && p.lng != null &&
      Math.abs(p.lat - item.lat) < 1e-5 && Math.abs(p.lng - item.lng) < 1e-5);
  if (match?.openingHours?.length) {
    return { windows: windowsForWeekday(match.openingHours, weekdayKeyFromDate(date)) };
  }
  const id = match?.googlePlaceId || item.placeId;
  return id && id !== match?.id ? { id } : {};
}

export type RouteHoursOptions = Pick<SequenceOptions, 'tripStartDate' | 'places' | 'loadHours'>;

async function lookupHours(sources: ReturnType<typeof hoursSource>[], load: SequenceOptions['loadHours']) {
  const ids = [...new Set(sources.map(source => source.id).filter(googleVenueId))];
  const batch = ids.length ? await load?.(ids.slice(0, MAX_HOURS_LOOKUPS)).catch(() => undefined) : undefined;
  const notices = [];
  if (batch && Object.keys(batch.hours).length) notices.push('Opening hours from Google Maps.');
  if (batch?.limited || ids.length > MAX_HOURS_LOOKUPS) notices.push('Some hours could not be checked within the lookup limit.');
  return {
    notices,
    windowsFor({ id, windows }: ReturnType<typeof hoursSource>, date: Date | null) {
      return date && id ? hoursOnDate(batch?.hours[id], date) : windows;
    },
  };
}

/** Calendar planning may adjust visit times. Map sequencing keeps appointments fixed. */
export async function calendarStops(
  items: Located[], mode: TransportModeName, options: RouteHoursOptions,
) {
  const date = items.length ? visitDate(items, options.tripStartDate) : null;
  const sources = items.map(item => hoursSource(item, date, options.places));
  const closed = sources.some(source => source.windows?.length === 0);
  const hours = await lookupHours(sources, items.length >= 2 && !closed ? options.loadHours : undefined);
  const stops = items.map((item, i): DayStop => {
    const windows = hours.windowsFor(sources[i], date);
    return {
      id: item.id, title: item.title, lat: item.lat, lng: item.lng,
      dwellMinutes: visitDuration(item),
      travelMinutes: item.travelMinutes, travelToId: item.travelToId, travelKind: item.travelKind,
      outboundMode: resolveTransportMode(item.transportMode, mode),
      windows, hoursKnown: windows !== undefined,
    };
  });
  return { date, stops, notices: hours.notices };
}

export function calendarConflict(plan: DayRoutePlan, notices: string[]) {
  const conflict = plan.stops.find(stop => stop.hoursViolation);
  if (!conflict) return;
  return [`Day unchanged. Check opening hours for ${conflict.title}.`, ...notices].join(' ');
}

export function visitDuration(item: Pick<Activity, 'category' | 'startTime' | 'endTime'>) {
  const start = timeToMinutes(item.startTime);
  const end = timeToMinutes(item.endTime);
  if (start != null && end != null && end !== start) return (end - start + 1440) % 1440;
  if (item.category === 'Food') return 75;
  return item.category === 'Hotel' ? 30 : 60;
}

/** Only apply the order. Saved times are appointments, never fields to rewrite. */
export async function planSmartSequence(days: Activity[][], options: SequenceOptions) {
  const updates: SequenceEntry[] = [];
  const undo: SequenceEntry[] = [];
  const skipped: string[] = [];
  const modes = new Set<string>();
  let missingHours = 0;
  let estimated = false;
  let travel = 0;
  let plannedDays = 0;

  const candidates = days.flatMap(day => {
    const ordered = [...day].sort((a, b) => a.order - b.order);
    const mapped = ordered.filter(located);
    const dayIndex = ordered[0].dayIndex;
    const starts = mapped.map(item => timeToMinutes(item.startTime));
    const dayStartMin = Math.min(9 * 60, ...starts.map(start => start ?? 9 * 60));
    const dayEndMin = Math.max(21 * 60, ...mapped.map((item, i) => (starts[i] ?? 0) + visitDuration(item)));
    // Reject overfull days before fetching routes or considering permutations.
    if (mapped.reduce((sum, item) => sum + visitDuration(item), 0) > dayEndMin - dayStartMin) {
      skipped.push(`Day ${dayIndex + 1} unchanged. The visits exceed the available time.`);
      return [];
    }
    const date = visitDate(day, options.tripStartDate);
    const sources = mapped.map(item => hoursSource(item, date, options.places));
    const closed = sources.findIndex(source => source.windows?.length === 0);
    if (closed !== -1) {
      skipped.push(`Day ${dayIndex + 1} unchanged. ${mapped[closed].title} is closed that day.`);
      return [];
    }
    return [{ ordered, mapped, dayIndex, starts, dayStartMin, dayEndMin, date, sources }];
  });

  // One batch for all days, even when a venue appears more than once.
  const hours = await lookupHours(candidates.flatMap(day => day.sources), options.loadHours);
  for (const { ordered, mapped, dayIndex, starts, dayStartMin, dayEndMin, date, sources } of candidates) {
    const mode = resolveTransportMode(options.tripMode);
    const stops = mapped.map((item, i): DayStop => {
      const windows = hours.windowsFor(sources[i], date);
      return {
        id: item.id, title: item.title, lat: item.lat, lng: item.lng,
        fixedStartMin: starts[i] ?? undefined,
        dwellMinutes: visitDuration(item),
        travelMinutes: item.travelMinutes, travelToId: item.travelToId, travelKind: item.travelKind,
        outboundMode: resolveTransportMode(item.transportMode, mode),
        windows, hoursKnown: windows !== undefined,
      };
    });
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
    modes.add(routeModeLabel(stops, plan));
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
  return { updates, undo, message: [...messages, ...hours.notices, ...skipped].join(' ') };
}
