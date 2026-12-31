import type { ItineraryItem, Trip } from '@/types';
import { legMinutes, withTravelModes } from './legMinutes';
import { tripEvents } from './tripEvents';
export { routeKey } from './tripEvents';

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

export function buildItineraryCalendar(
  trip: Pick<Trip, 'id' | 'name' | 'startDate' | 'defaultTransportMode'>,
  items: Parameters<typeof tripEvents>[1],
  estimates: ReadonlyMap<string, number> = new Map()
) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TravelApp//Itinerary//EN',
    'X-WR-CALNAME:' + escapeText(trip.name)];
  const created = stamp(Date.now());
  const stops = withTravelModes(items, trip.defaultTransportMode);
  const { events, legs, gaps } = tripEvents(trip, stops, estimates, legMinutes);
  for (const { ids, title, start, end, allDay, location, notes } of events) {
    const format = (ms: number) => allDay ? stamp(ms).slice(0, 8) : stamp(ms);
    const uid = [trip.id, ...ids].map(encodeURIComponent).join('/');
    const separator = allDay ? ';VALUE=DATE:' : ':';
    lines.push('BEGIN:VEVENT', 'UID:' + uid + '@itinerary.travelapp', 'DTSTAMP:' + created,
      'SUMMARY:' + escapeText(title), 'DTSTART' + separator + format(start), 'DTEND' + separator + format(end));
    if (location) lines.push('LOCATION:' + escapeText(location));
    if (notes) lines.push('DESCRIPTION:' + escapeText(notes));
    lines.push('END:VEVENT');
  }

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
