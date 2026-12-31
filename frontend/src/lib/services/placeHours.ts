import type { OpeningWindow } from './dayRoutePlanner.ts';

export type PlaceHours = {
  regular?: OpeningWindow[][];
  current?: Record<string, OpeningWindow[]>;
};

export type HoursBatch = { hours: Record<string, PlaceHours>; limited: boolean };
export const MAX_HOURS_LOOKUPS = 24;

export function googleVenueId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{10,255}$/.test(id) &&
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
}

export function hoursOnDate(hours: PlaceHours | undefined, date: Date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
  return hours?.current?.[day] ?? hours?.regular?.[date.getDay()];
}

// The response belongs to this action only. It must never enter the offline trip store.
export async function requestPlaceHours(
  origin: string, tripId: string, ids: string[], token: string | undefined
): Promise<HoursBatch | undefined> {
  if (!token || !ids.length) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const response = await fetch(origin + '/api/places/hours', {
      method: 'POST', signal: controller.signal, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ tripId, placeIds: ids.slice(0, MAX_HOURS_LOOKUPS) }),
    });
    if (!response.ok) return;
    const result = await response.json() as HoursBatch;
    if (result?.hours && typeof result.hours === 'object') return result;
  } catch {
    // Keep manual hours and let the planner identify any missing ones.
  } finally {
    clearTimeout(timer);
  }
}
