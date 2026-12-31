import { resolveActivityTimeZone } from './activityTimeZone';
import { estimateTravelMinutes, resolveTransportMode, timeToMinutes, type TransportModeName } from './services/dayRoutePlanner';

type Point = { lat?: number | null; lng?: number | null };

function located(p: Point): p is { lat: number; lng: number } {
  return p.lat != null && p.lng != null && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

/** Same distance and speed model as the planner when directions are unavailable. */
export function legMinutes(from: Point & { transportMode?: string | null }, to: Point, mode = resolveTransportMode(from.transportMode)): number | null {
  return located(from) && located(to) ? estimateTravelMinutes(from, to, mode) : null;
}

type TimedStop = NonNullable<Parameters<typeof resolveActivityTimeZone>[0]> & {
  startTime?: string | null;
  endTime?: string | null;
};

/** Time between visits can include breaks. Avoid comparing different local clocks. */
export function scheduledGap(from: TimedStop, to: TimedStop): number | null {
  const start = timeToMinutes(from.startTime);
  const end = timeToMinutes(from.endTime);
  const next = timeToMinutes(to.startTime);
  if (end == null || next == null || (start != null && end < start)) return null;
  if (resolveActivityTimeZone(from).timeZone !== resolveActivityTimeZone(to).timeZone) return null;
  return next - end;
}

export function withTravelModes<T extends { transportMode?: string | null }>(
  items: readonly T[], defaultMode?: TransportModeName
) {
  const fallback = resolveTransportMode(defaultMode);
  return items.map(item => ({ ...item, transportMode: resolveTransportMode(item.transportMode, fallback) }));
}
