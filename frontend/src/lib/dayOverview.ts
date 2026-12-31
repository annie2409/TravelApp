import { resolveTransportMode, timeToMinutes, type TransportModeName } from './services/dayRoutePlanner';
import { legMinutes } from './legMinutes';

type Visit = { startTime?: string | null; endTime?: string | null };
type Stop = Visit & Parameters<typeof legMinutes>[0] & { id: string; order: number; dayIndex: number };

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? hours + 'h' + (rest ? ' ' + rest + 'm' : '') : rest + ' min';
}

export function stayMinutes(stop: Visit): number | null {
  const start = timeToMinutes(stop.startTime);
  const end = timeToMinutes(stop.endTime);
  if (start == null || end == null) return null;
  return (end - start + 1440) % 1440 || null;
}

/** Distinguish missing information from a real zero-minute transfer. */
export function dayOverview(items: readonly Stop[], defaultMode?: TransportModeName) {
  const ordered = [...items].sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order);
  let visits = 0, travel = 0, unknownVisits = 0, unknownLegs = 0;
  ordered.forEach((stop, i) => {
    const stay = stayMinutes(stop);
    if (stay == null) unknownVisits++;
    else visits += stay;
    const next = ordered[i + 1];
    if (!next || next.dayIndex !== stop.dayIndex) return;
    const duration = legMinutes(stop, next, resolveTransportMode(stop.transportMode, defaultMode));
    if (duration == null) unknownLegs++;
    else travel += duration;
  });
  return { visits, travel, unknownVisits, unknownLegs };
}
