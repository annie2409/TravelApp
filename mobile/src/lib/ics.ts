import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIcsLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

export function toIcsDate(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function parseTripStartLocal(startDate?: string | null): Date {
  const raw = startDate?.substring(0, 10);
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T00:00:00`);
  }
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function parseHm(time: string): { hours: number; minutes: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

function eventBounds(
  tripStart: Date,
  item: ItineraryItem
): { allDay: boolean; start: Date; end: Date } {
  const day = addDays(tripStart, Math.max(0, item.dayIndex));
  const startParts = item.startTime ? parseHm(item.startTime) : null;

  if (!startParts) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    return { allDay: true, start, end: addDays(start, 1) };
  }

  const start = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    startParts.hours,
    startParts.minutes,
    0
  );

  const endParts = item.endTime ? parseHm(item.endTime) : null;
  let end: Date;
  if (endParts) {
    end = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      endParts.hours,
      endParts.minutes,
      0
    );
    if (end <= start) end = addDays(end, 1);
  } else {
    end = new Date(start.getTime() + 60 * 60 * 1000);
  }

  return { allDay: false, start, end };
}

/** Build a VCALENDAR document for a trip's itinerary (F10.1). */
export function buildTripIcs(
  trip: Trip,
  items: ItineraryItem[],
  options?: { now?: Date }
): string {
  const tripStart = parseTripStartLocal(trip.startDate);
  const stamp = toIcsLocalDateTime(options?.now ?? new Date());
  const calName = escapeIcsText(trip.name || 'Trip');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WanderSync//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${calName}`,
  ];

  const sorted = [...items].sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    return (a.order ?? 0) - (b.order ?? 0);
  });

  for (const item of sorted) {
    const { allDay, start, end } = eventBounds(tripStart, item);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${item.id}@wandersync`);
    lines.push(`DTSTAMP:${stamp}`);
    if (allDay) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(start)}`);
      lines.push(`DTEND;VALUE=DATE:${toIcsDate(end)}`);
    } else {
      lines.push(`DTSTART:${toIcsLocalDateTime(start)}`);
      lines.push(`DTEND:${toIcsLocalDateTime(end)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(item.title || 'Activity')}`);
    if (item.location?.trim()) {
      lines.push(`LOCATION:${escapeIcsText(item.location.trim())}`);
    }
    const descriptionParts = [
      item.notes?.trim(),
      item.category ? `Category: ${item.category}` : null,
      item.status ? `Status: ${item.status}` : null,
    ].filter(Boolean) as string[];
    if (descriptionParts.length) {
      lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function tripIcsFilename(trip: Trip): string {
  const base = (trip.name || 'trip')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const day = trip.startDate?.substring(0, 10) || toIcsDate(new Date());
  return `${base || 'trip'}-${day}.ics`;
}
