import type { ItineraryItem, Trip } from '@/types';
import { buildGoogleCalendarExport, extractYmd } from './googleCalendar';

type Stop = Pick<ItineraryItem, 'id' | 'title' | 'order' | 'dayIndex' | 'date' |
  'startTime' | 'endTime' | 'location' | 'lat' | 'lng' | 'timeZone' | 'timeZoneManual' |
  'notes' | 'transportMode'>;

const verbs: Record<string, string> = {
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

function escapeText(value: string) {
  return value.replace(/([\\;,])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 folds at 75 octets, including the continuation space.
function fold(line: string) {
  let bytes = 0;
  let result = '';
  for (const char of line) {
    const code = char.codePointAt(0)!;
    const size = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

function stamp(ms: number) {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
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

export function buildItineraryCalendar(
  trip: Pick<Trip, 'id' | 'name' | 'startDate'>,
  items: readonly Stop[],
  estimates: ReadonlyMap<string, number> = new Map()
) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TravelApp//Itinerary//EN',
    'X-WR-CALNAME:' + escapeText(trip.name)];
  const created = stamp(Date.now());
  const stops = [...items].sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order ||
    (a.startTime || '99:99').localeCompare(b.startTime || '99:99')).map(item => {
    if (!extractYmd(item.date) && !extractYmd(trip.startDate)) throw new Error('Missing date');
    const { dates, ctz, allDay } = buildGoogleCalendarExport(item, { tripStartDate: trip.startDate });
    const [start, end] = dates.split('/');
    const times = allDay ? null : { start: instant(start, ctz), end: instant(end, ctz) };
    return { item, start, end, times, title: item.title.trim() || 'Activity' };
  });

  function event(ids: string[], title: string, start: string, end: string,
    location?: string | null, notes?: string | null) {
    const uid = [trip.id, ...ids].map(encodeURIComponent).join('/');
    const separator = start.length === 8 ? ';VALUE=DATE:' : ':';
    lines.push('BEGIN:VEVENT', 'UID:' + uid + '@itinerary.travelapp', 'DTSTAMP:' + created,
      'SUMMARY:' + escapeText(title), 'DTSTART' + separator + start, 'DTEND' + separator + end);
    if (location) lines.push('LOCATION:' + escapeText(location));
    if (notes) lines.push('DESCRIPTION:' + escapeText(notes));
    lines.push('END:VEVENT');
  }

  let legs = 0;
  let gaps = 0;
  stops.forEach(({ item, title, start, end, times }, index) => {
    event([item.id], title, times ? stamp(times.start) : start, times ? stamp(times.end) : end,
      item.location, item.notes);
    const next = stops[index + 1];
    if (!times || !next?.times || item.dayIndex !== next.item.dayIndex ||
        start.slice(0, 8) !== next.start.slice(0, 8) || times.end >= next.times.start) return;

    const minutes = estimates.get(routeKey(item, next.item));
    const arrival = minutes && minutes > 0
      ? Math.min(times.end + minutes * 60000, next.times.start)
      : next.times.start;
    if (!minutes) gaps++;
    const mode = item.transportMode || 'Walking';
    event([item.id, next.item.id], (verbs[mode] || mode) + ' from ' + title + ' to ' + next.title,
      stamp(times.end), stamp(arrival), next.item.location);
    legs++;
  });
  lines.push('END:VCALENDAR', '');
  return { content: lines.map(fold).join('\r\n'), legs, gaps };
}

export function downloadItineraryCalendar(trip: Trip, items: ItineraryItem[], estimates: ReadonlyMap<string, number>) {
  const { content, legs, gaps } = buildItineraryCalendar(trip, items, estimates);
  const link = document.createElement('a');
  link.download = (trip.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 64) || 'trip') + '.ics';
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return { legs, gaps };
}
