import { buildGoogleCalendarExport, extractYmd, type GoogleCalendarActivityInput } from './googleCalendar.ts';

type Stop = GoogleCalendarActivityInput & {
  id: string;
  title: string;
  order: number;
  dayIndex: number;
  transportMode?: string | null;
  travelToId?: string | null;
  travelMinutes?: number | null;
  travelKind?: string | null;
};

export type TripEvent = {
  ids: string[];
  title: string;
  start: number;
  end: number;
  allDay: boolean;
  timeZone: string;
  location?: string | null;
  notes?: string | null;
};

const verbs: Record<string, string> = {
  Flight: 'Fly',
  Train: 'Take a train',
  Bus: 'Take a bus',
  Ferry: 'Take a ferry',
  Custom: 'Travel',
  Driving: 'Drive',
  Walking: 'Walk',
  Cycling: 'Cycle',
  'Taxi / Ride Share': 'Take a taxi or ride share',
  'Public Transport': 'Take public transport',
};

export function routeKey(from: Stop, to: Stop) {
  return JSON.stringify([from.id, to.id, from.lat, from.lng, to.lat, to.lng,
    from.transportMode, from.date, from.endTime || from.startTime]);
}

// Convert the single-event export's wall clock to an instant. Recheck the
// offset at the destination instant because daylight saving may have changed.
function instant(local: string, timeZone: string) {
  const wall = Date.UTC(+local.slice(0, 4), +local.slice(4, 6) - 1, +local.slice(6, 8),
    +local.slice(9, 11), +local.slice(11, 13));
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  });
  let ms = wall;
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(format.formatToParts(ms).map(p => [p.type, Number(p.value)]));
    const delta = wall - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    if (!delta) return ms;
    ms += delta;
  }
  throw new Error('Nonexistent local time');
}

export function tripEvents(
  trip: { startDate?: string | null },
  items: readonly Stop[],
  estimates: ReadonlyMap<string, number> = new Map(),
  estimateMinutes?: (from: Stop, to: Stop) => number | null
) {
  const events: TripEvent[] = [];
  const stops = [...items].sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order ||
    (a.startTime || '99:99').localeCompare(b.startTime || '99:99')).map(item => {
    if (!extractYmd(item.date) && !extractYmd(trip.startDate)) throw new Error('Missing date');
    const { dates, ctz, allDay } = buildGoogleCalendarExport(item, { tripStartDate: trip.startDate });
    const [start, end] = dates.split('/');
    const times = allDay ? null : { start: instant(start, ctz), end: instant(end, ctz) };
    return { item, start, end, ctz, times, title: item.title.trim() || 'Activity' };
  });

  let legs = 0;
  let gaps = 0;
  stops.forEach(({ item, title, start, end, ctz, times }, index) => {
    events.push({
      ids: [item.id], title, location: item.location, notes: item.notes,
      allDay: !times, timeZone: times ? ctz : 'UTC',
      start: times?.start ?? instant(start + 'T000000', 'UTC'),
      end: times?.end ?? instant(end + 'T000000', 'UTC'),
    });
    const next = stops[index + 1];
    if (!times || !next?.times || item.dayIndex !== next.item.dayIndex ||
        start.slice(0, 8) !== next.start.slice(0, 8) || times.end >= next.times.start) return;

    const entered = item.travelToId === next.item.id ? item.travelMinutes : null;
    if (entered === 0) return;
    const minutes = entered ?? estimates.get(routeKey(item, next.item)) ?? estimateMinutes?.(item, next.item);
    const arrival = minutes && minutes > 0
      ? Math.min(times.end + minutes * 60000, next.times.start)
      : next.times.start;
    if (!minutes) gaps++;
    const mode = (entered != null && item.travelKind) || item.transportMode || 'Driving';
    events.push({
      ids: [item.id, next.item.id],
      title: (verbs[mode] || mode) + ' from ' + title + ' to ' + next.title,
      start: times.end, end: arrival, allDay: false, timeZone: ctz,
      location: next.item.location,
    });
    legs++;
  });
  return { events, legs, gaps };
}
