import { windowsFromGooglePeriods } from './services/dayRoutePlanner';
import type { PlaceHours } from './services/placeHours';

type Point = { day?: number; hour?: number; minute?: number };
type Schedule = { periods?: { open?: Point; close?: Point }[]; openNow?: boolean };
type Details = {
  regularOpeningHours?: Schedule;
  currentOpeningHours?: Schedule;
  utcOffsetMinutes?: number;
  businessStatus?: string;
};

function time(point?: Point) {
  if (!point) return;
  const { day, hour = 0, minute = 0 } = point;
  if (day == null || ![day, hour, minute].every(Number.isInteger) ||
    day < 0 || day > 6 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return;
  return { day, hours: hour, minutes: minute };
}

function week(schedule?: Schedule) {
  const raw = schedule?.periods ?? (schedule?.openNow === false ? [] : undefined);
  if (!Array.isArray(raw)) return;
  const periods = raw.map(p => ({ open: time(p.open), close: time(p.close) }));
  if (periods.some((p, i) => !p.open || (!p.close &&
    (raw[i].close || periods.length !== 1 || p.open.day || p.open.hours || p.open.minutes)))) return;
  return Array.from({ length: 7 }, (_, day) => windowsFromGooglePeriods(periods, day));
}

export function openingWindows(details: Details, now = Date.now()): PlaceHours | undefined {
  if (details.businessStatus === 'CLOSED_PERMANENTLY') return { regular: week({ periods: [] }) };
  const regular = week(details.regularOpeningHours);
  const upcoming = week(details.currentOpeningHours);
  const offset = details.utcOffsetMinutes;
  if (upcoming && offset != null && Number.isInteger(offset) && Math.abs(offset) <= 14 * 60) {
    // Google returns the next seven local calendar days, including holiday exceptions.
    const current: NonNullable<PlaceHours['current']> = {};
    for (let i = 0; i < 7; i++) {
      const day = new Date(now + (offset + 1440 * i) * 60_000);
      current[day.toISOString().slice(0, 10)] = upcoming[day.getUTCDay()];
    }
    return { regular, current };
  }
  return regular ? { regular } : undefined;
}

// App Hosting runs as a service account. Keep its short-lived identity on the server.
async function placesHeaders(signal: AbortSignal): Promise<Record<string, string>> {
  const key = process.env.GOOGLE_PLACES_SERVER_API_KEY || process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (key) return { 'X-Goog-Api-Key': key };
  const project = process.env.PLACES_QUOTA_PROJECT;
  if (!project) throw new Error('Places unavailable');
  const response = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' }, cache: 'no-store', redirect: 'error', signal }
  );
  if (!response.ok) throw new Error('Places unavailable');
  const { access_token: token } = await response.json();
  if (!token) throw new Error('Places unavailable');
  return { Authorization: 'Bearer ' + token, 'X-Goog-User-Project': project };
}

export async function fetchPlaceHours(ids: string[]) {
  const hours: Record<string, PlaceHours> = {};
  if (!ids.length) return hours;
  const signal = AbortSignal.timeout(5500);
  const headers = await placesHeaders(signal);
  const queue = [...ids];
  async function worker() {
    while (queue.length && !signal.aborted) {
      const id = queue.shift()!;
      try {
        const response = await fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(id), {
          headers: {
            ...headers,
            'X-Goog-FieldMask': 'regularOpeningHours.periods,currentOpeningHours.periods,currentOpeningHours.openNow,utcOffsetMinutes,businessStatus',
          },
          cache: 'no-store', redirect: 'error', signal,
        });
        if (!response.ok) continue;
        const result = openingWindows(await response.json());
        if (result) hours[id] = result;
      } catch {
        // One unreachable venue must not discard the rest of the day.
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));
  return hours;
}
