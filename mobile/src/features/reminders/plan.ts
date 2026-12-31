import { normalizeIanaTimeZone, resolveActivityTimeZone } from '../../lib/activityTimeZone.ts';
import { extractYmd, parseWallClockTime, resolveActivityCalendarDateYmd } from '../../lib/googleCalendar.ts';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';

// Keep the existing on-device format: 0 means off and an absent key inherits.
export type ReminderTiming = number | 'start';
export type Preferences = Record<string, ReminderTiming | undefined>;
const maxLead = 24 * 60;

export function isTiming(value: unknown): value is ReminderTiming {
  return value === 'start' || (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maxLead);
}

export function customLead(hours: string, minutes: string): number | undefined {
  if (!/^\d*$/.test(hours) || !/^\d*$/.test(minutes)) return;
  const total = Number(hours) * 60 + Number(minutes);
  return total > 0 && total <= maxLead ? total : undefined;
}

export function timingLabel(value: ReminderTiming) {
  if (value === 'start') return 'At activity start';
  if (value === 0) return 'Off';
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return [hours && hours + ' hr', minutes && minutes + ' min'].filter(Boolean).join(' ') + ' before';
}
export type ReminderTrip = Pick<Trip, 'id' | 'name' | 'startDate' | 'endDate'> & {
  items: Pick<ItineraryItem, 'id' | 'title' | 'date' | 'dayIndex' | 'startTime' |
    'timeZone' | 'timeZoneManual' | 'lat' | 'lng' | 'location' | 'status'>[];
};
export const prefix = 'itinerary:';
export const keyFor = (trip?: string, item?: string) =>
  item ? 'event:' + item : trip ? 'trip:' + trip : 'default';

export function timingFor(p: Preferences, trip?: string, item?: string): ReminderTiming {
  return p[keyFor(trip, item)] ?? (item ? timingFor(p, trip) : trip ? timingFor(p) : 30);
}

// Resolve a wall clock in the activity zone. Reject nonexistent spring-forward times.
function wallClock(day: string, time: string, zone: string) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const local = (ms: number) => {
    const parts = Object.fromEntries(format.formatToParts(ms).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute;
  };
  const target = day + 'T' + time;
  const base = Date.parse(target + 'Z');
  if (!Number.isFinite(base)) return;
  let ms = base;
  for (let i = 0; i < 3; i++) {
    const actual = local(ms);
    if (actual === target) return { ms, local };
    ms += base - Date.parse(actual + 'Z');
  }
}

export type Reminder = { identifier: string; at: number; title: string; body: string };

export function plan(trips: ReminderTrip[], prefs: Preferences, now: number) {
  const reminders: Reminder[] = [];
  for (const trip of trips) {
    const start = extractYmd(trip.startDate);
    const end = extractYmd(trip.endDate);
    if (!start || !end || start > end) continue;
    for (const item of trip.items) {
      const timing = timingFor(prefs, trip.id, item.id);
      if (timing === 0 || /^(cancelled|canceled|done|completed)$/i.test(item.status ?? '')) continue;
      const parsed = parseWallClockTime(item.startTime);
      if (!parsed || (item.date && !extractYmd(item.date))) continue;
      const time = [parsed.hours, parsed.minutes].map(n => String(n).padStart(2, '0')).join(':');
      const zone = normalizeIanaTimeZone(item.timeZone) ?? resolveActivityTimeZone(item).timeZone;
      const day = resolveActivityCalendarDateYmd(item, { tripStartDate: start, fallbackTimeZone: zone });
      if (day < start || day > end) continue;
      const clock = wallClock(day, time, zone);
      if (!clock) continue;
      const at = timing === 'start' ? clock.ms : clock.ms - timing * 60000;
      if (at <= now || clock.local(at).slice(0, 10) < start) continue;
      reminders.push({
        identifier: prefix + item.id + ':' + at, at, title: item.title,
        body: trip.name + ' · ' + time + ' (' + zone + ')',
      });
    }
  }
  return reminders.sort((a, b) => a.at - b.at);
}

type Pending = { identifier: string; content: { title?: string | null; body?: string | null } };
export function changes(pending: Pending[], planned: Reminder[]) {
  const owned = pending.filter(p => p.identifier.startsWith(prefix));
  const room = Math.max(0, 60 - (pending.length - owned.length));
  const add = new Map(planned.slice(0, room).map(r => [r.identifier, r]));
  const cancel: string[] = [];
  for (const { identifier, content } of owned) {
    const next = add.get(identifier);
    if (next && next.title === content.title && next.body === content.body) add.delete(identifier);
    else cancel.push(identifier);
  }
  return { cancel, add: [...add.values()] };
}
