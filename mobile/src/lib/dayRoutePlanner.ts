// Pure day-route optimiser (PRODUCT_SPEC F3.5 / F4 MVP — no OR-Tools).
// Deterministic for the same inputs (fixed seed / exhaustive or NN+2-opt).

export type TransportModeName =
  | 'Walking'
  | 'Public Transport'
  | 'Driving'
  | 'Taxi / Ride Share'
  | 'Cycling';

export const TRANSPORT_MODES: TransportModeName[] = [
  'Walking',
  'Public Transport',
  'Driving',
  'Taxi / Ride Share',
  'Cycling',
];

export const DEFAULT_TRANSPORT_MODE: TransportModeName = 'Driving';

/** Metres per minute for haversine fallback estimates. */
const MODE_SPEED_M_PER_MIN: Record<TransportModeName, number> = {
  Walking: 80,
  Cycling: 250,
  Driving: 500,
  'Taxi / Ride Share': 500,
  'Public Transport': 350,
};

export interface OpeningWindow {
  openMin: number; // minutes from midnight
  closeMin: number;
}

export type Transfer = {
  travelToId?: string | null;
  travelMinutes?: number | null;
  travelKind?: string | null;
};

export const TRANSFER_KINDS = ['Flight', 'Train', 'Bus', 'Ferry', 'Custom'] as const;

export function transferPatch(toId: string, minutes: string, kind: string): Transfer | null {
  if (!/^\d{1,4}$/.test(minutes) || Number(minutes) > 1440) return null;
  if (kind && !TRANSFER_KINDS.some(option => option === kind)) return null;
  return { travelToId: toId, travelMinutes: Number(minutes), travelKind: kind || null };
}

export const CLEAR_TRANSFER = { travelToId: null, travelMinutes: null, travelKind: null };

/** An entered time belongs to a directed pair, never to a replacement destination. */
export function transferMinutes(from: Transfer, to: { id?: string }): number | null {
  return from.travelToId && from.travelToId === to.id ? from.travelMinutes ?? null : null;
}

export interface DayStop extends Transfer {
  id: string;
  title: string;
  lat: number;
  lng: number;
  /** Dwell in minutes; default 60. */
  dwellMinutes?: number;
  /** Used by Smart sequence to respect existing appointments. */
  fixedStartMin?: number;
  /** Mode leaving this stop, including when it moves. */
  outboundMode?: TransportModeName;
  /** Known hours with no matching window means closed for the day. */
  windows?: OpeningWindow[];
  hoursKnown?: boolean;
}

export interface PlanDayOptions {
  dayStartMin?: number; // default 9:00
  dayEndMin?: number; // default 21:00
  transportMode?: TransportModeName;
  /** travelMinutes[i][j] = time from stops[i] → stops[j] */
  travelMinutes: number[][];
  /** Soft weight for waiting outside hours before open. */
  waitPenalty?: number;
}

export interface PlannedStop {
  id: string;
  title: string;
  order: number;
  arriveMin: number;
  startMin: number;
  endMin: number;
  travelFromPrevMin: number;
  waitMin: number;
  hoursViolation: boolean;
}

export interface DayRoutePlan {
  stops: PlannedStop[];
  totalTravelMin: number;
  totalWaitMin: number;
  feasible: boolean;
  warnings: string[];
  transportMode: TransportModeName;
  usedEstimateMatrix: boolean;
}

export function timeToMinutes(t: string | null | undefined): number | null {
  if (!t) return null;
  const m = t.trim().match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);
  if (!m) return null;
  const minutes = Number(m[1]) * 60 + Number(m[2]);
  return minutes <= 1440 ? minutes : null;
}

export function minutesToTime(min: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export function weekdayKeyFromDate(date: Date): (typeof WEEKDAY_KEYS)[number] {
  return WEEKDAY_KEYS[date.getDay()];
}

/** Convert Place Library openingHours for one weekday into windows. */
export function windowsForWeekday(
  periods: { weekday: string; open: string; close: string }[] | null | undefined,
  weekday: string
): OpeningWindow[] {
  if (!periods?.length) return [];
  const day = WEEKDAY_KEYS.findIndex(key => key === weekday);
  if (day < 0) return [];
  const previous = WEEKDAY_KEYS[(day + 6) % 7];
  const windows: OpeningWindow[] = [];
  for (const p of periods) {
    const openMin = timeToMinutes(p.open);
    const closeMin = timeToMinutes(p.close);
    if (openMin == null || closeMin == null) continue;
    if (p.weekday === weekday) {
      windows.push({ openMin, closeMin: closeMin <= openMin ? 1440 : closeMin });
    } else if (p.weekday === previous && closeMin <= openMin && closeMin > 0) {
      windows.push({ openMin: 0, closeMin });
    }
  }
  return windows;
}

/** Google Places periods (day 0=Sun) → windows for a JS Date weekday. */
export function windowsFromGooglePeriods(
  periods: { open?: { day?: number; hours?: number; minutes?: number }; close?: { day?: number; hours?: number; minutes?: number } }[] | null | undefined,
  dayOfWeek: number
): OpeningWindow[] {
  if (!periods?.length) return [];
  const windows: OpeningWindow[] = [];
  for (const p of periods) {
    if (p.open?.day == null) continue;
    // Places represents an always-open business with Sunday midnight and no close.
    if (!p.close) return [{ openMin: 0, closeMin: 1440 }];
    const openMin = (p.open.hours ?? 0) * 60 + (p.open.minutes ?? 0);
    const closeMin = (p.close.hours ?? 0) * 60 + (p.close.minutes ?? 0);
    const span = ((p.close.day ?? p.open.day) - p.open.day + 7) % 7;
    const offset = (dayOfWeek - p.open.day + 7) % 7;
    const end = span * 1440 + closeMin;
    const start = offset * 1440;
    if (offset === 0 || start < end) {
      windows.push({
        openMin: offset === 0 ? openMin : 0,
        closeMin: end <= openMin ? 1440 : Math.min(1440, end - start),
      });
    }
  }
  return windows;
}

export function haversineMetres(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateTravelMinutes(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  mode: TransportModeName
): number {
  const metres = haversineMetres(a, b);
  const speed = MODE_SPEED_M_PER_MIN[mode] || MODE_SPEED_M_PER_MIN.Walking;
  return Math.max(1, Math.round(metres / speed));
}

export function buildHaversineMatrix(
  stops: DayStop[],
  mode: TransportModeName
): number[][] {
  const n = stops.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      matrix[i][j] = transferMinutes(stops[i], stops[j]) ?? estimateTravelMinutes(stops[i], stops[j], stops[i].outboundMode ?? mode);
    }
  }
  return matrix;
}

function earliestFeasibleStart(
  arriveMin: number,
  dwell: number,
  windows: OpeningWindow[] | undefined
): { start: number; wait: number; violation: boolean } {
  if (!windows?.length) {
    return { start: arriveMin, wait: 0, violation: false };
  }
  let best: { start: number; wait: number; violation: boolean } | null = null;
  for (const w of windows) {
    const start = Math.max(arriveMin, w.openMin);
    if (start + dwell <= w.closeMin) {
      const candidate = { start, wait: start - arriveMin, violation: false };
      if (!best || candidate.start < best.start) best = candidate;
    }
  }
  if (best) return best;

  // Cannot fit full dwell inside any window — still place visit, mark violation.
  let start = arriveMin;
  const openAfter = windows
    .filter((w) => w.closeMin > arriveMin)
    .map((w) => Math.max(w.openMin, arriveMin));
  if (openAfter.length) start = Math.min(...openAfter);
  return { start, wait: Math.max(0, start - arriveMin), violation: true };
}

function simulateOrder(
  stops: DayStop[],
  order: number[],
  travelMinutes: number[][],
  dayStartMin: number,
  dayEndMin: number,
  waitPenalty: number
): { planned: PlannedStop[]; score: number; feasible: boolean; totalTravel: number; totalWait: number; warnings: string[] } {
  const planned: PlannedStop[] = [];
  const warnings: string[] = [];
  let cursor = dayStartMin;
  let totalTravel = 0;
  let totalWait = 0;
  let feasible = true;
  let score = 0;

  for (let pos = 0; pos < order.length; pos++) {
    const idx = order[pos];
    const stop = stops[idx];
    const dwell = stop.dwellMinutes ?? 60;
    let travel = 0;
    if (pos > 0) {
      const prevIdx = order[pos - 1];
      travel = travelMinutes[prevIdx][idx] ?? 0;
      cursor += travel;
      totalTravel += travel;
      score += travel;
    }

    const arrival = cursor;
    const fixed = stop.fixedStartMin;
    const { start, violation } = earliestFeasibleStart(Math.max(cursor, fixed ?? 0), dwell, stop.windows);
    const wait = start - arrival;
    const closed = stop.hoursKnown === true && !stop.windows?.length;
    const missed = fixed != null && start !== fixed;
    cursor = start;
    totalWait += wait;
    score += wait * waitPenalty;

    const end = cursor + dwell;
    if (closed || missed || violation) {
      feasible = false;
      score += 10_000;
      if (closed) warnings.push(`${stop.title} is closed that day.`);
      else if (missed) warnings.push(`${stop.title} cannot fit at its saved time.`);
      else warnings.push(`${stop.title} may be closed during the planned visit.`);
    }
    if (stop.hoursKnown === false) {
      warnings.push(`No opening hours for ${stop.title}; assumed open.`);
    }
    if (end > dayEndMin) {
      feasible = false;
      score += 5_000 + (end - dayEndMin);
      warnings.push(`${stop.title} finishes after the day window.`);
    }

    planned.push({
      id: stop.id,
      title: stop.title,
      order: pos,
      arriveMin: cursor - wait,
      startMin: start,
      endMin: end,
      travelFromPrevMin: travel,
      waitMin: wait,
      hoursViolation: closed || violation || missed,
    });
    cursor = end;
  }

  return { planned, score, feasible, totalTravel, totalWait, warnings };
}

function permutations(n: number): number[][] {
  const base = Array.from({ length: n }, (_, i) => i);
  const result: number[][] = [];
  const used = Array(n).fill(false);
  const cur: number[] = [];
  const dfs = () => {
    if (cur.length === n) {
      result.push(cur.slice());
      return;
    }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true;
      cur.push(i);
      dfs();
      cur.pop();
      used[i] = false;
    }
  };
  dfs();
  return result;
}

function nearestNeighborOrder(n: number, travelMinutes: number[][]): number[] {
  if (n === 0) return [];
  const remaining = new Set(Array.from({ length: n }, (_, i) => i));
  // Start at geographic centroid-ish: stop with min average outbound (stable: lowest index on ties).
  let start = 0;
  let bestAvg = Infinity;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) if (i !== j) sum += travelMinutes[i][j];
    const avg = sum / Math.max(1, n - 1);
    if (avg < bestAvg || (avg === bestAvg && i < start)) {
      bestAvg = avg;
      start = i;
    }
  }
  const order = [start];
  remaining.delete(start);
  while (remaining.size) {
    const last = order[order.length - 1];
    let next = -1;
    let best = Infinity;
    for (const j of remaining) {
      const t = travelMinutes[last][j];
      if (t < best || (t === best && j < next)) {
        best = t;
        next = j;
      }
    }
    order.push(next);
    remaining.delete(next);
  }
  return order;
}

function twoOptImprove(
  order: number[],
  stops: DayStop[],
  travelMinutes: number[][],
  dayStartMin: number,
  dayEndMin: number,
  waitPenalty: number
): number[] {
  let best = order.slice();
  let bestScore = simulateOrder(stops, best, travelMinutes, dayStartMin, dayEndMin, waitPenalty).score;
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let k = i + 1; k < best.length; k++) {
        const next = best.slice();
        const reversed = next.slice(i, k + 1).reverse();
        for (let t = 0; t < reversed.length; t++) next[i + t] = reversed[t];
        const score = simulateOrder(stops, next, travelMinutes, dayStartMin, dayEndMin, waitPenalty).score;
        if (score < bestScore) {
          best = next;
          bestScore = score;
          improved = true;
        }
      }
    }
  }
  return best;
}

/**
 * Plan an optimal visit order for one day.
 * N ≤ 7: exhaustive permutations (deterministic).
 * N > 7: nearest-neighbour + 2-opt.
 */
export function planDayRoute(stops: DayStop[], options: PlanDayOptions): DayRoutePlan {
  const dayStartMin = options.dayStartMin ?? 9 * 60;
  const dayEndMin = options.dayEndMin ?? 21 * 60;
  const waitPenalty = options.waitPenalty ?? 0.5;
  const transportMode = options.transportMode ?? DEFAULT_TRANSPORT_MODE;
  const travelMinutes = options.travelMinutes;
  const warnings: string[] = [];

  if (stops.length === 0) {
    return {
      stops: [],
      totalTravelMin: 0,
      totalWaitMin: 0,
      feasible: true,
      warnings: ['No stops with coordinates on this day.'],
      transportMode,
      usedEstimateMatrix: false,
    };
  }

  if (stops.length === 1) {
    const sim = simulateOrder(stops, [0], travelMinutes, dayStartMin, dayEndMin, waitPenalty);
    return {
      stops: sim.planned,
      totalTravelMin: sim.totalTravel,
      totalWaitMin: sim.totalWait,
      feasible: sim.feasible,
      warnings: dedupe(sim.warnings),
      transportMode,
      usedEstimateMatrix: false,
    };
  }

  // Keep the original order on ties, including on days using the heuristic.
  let bestOrder = stops.map((_, i) => i);
  // Keep booked connections together, even when reversing a pair would look faster.
  const connections = bestOrder.filter(i => i + 1 < stops.length && transferMinutes(stops[i], stops[i + 1]) != null);
  const score = (order: number[]) => {
    if (connections.some(i => order[order.indexOf(i) + 1] !== i + 1)) return Infinity;
    return simulateOrder(stops, order, travelMinutes, dayStartMin, dayEndMin, waitPenalty).score;
  };
  let bestScore = score(bestOrder);
  if (stops.length <= 7) {
    for (const order of permutations(stops.length)) {
      const value = score(order);
      if (value < bestScore) {
        bestScore = value;
        bestOrder = order;
      }
    }
  } else {
    const nn = nearestNeighborOrder(stops.length, travelMinutes);
    const improved = twoOptImprove(nn, stops, travelMinutes, dayStartMin, dayEndMin, waitPenalty);
    if (score(improved) < bestScore) bestOrder = improved;
    warnings.push('Large day: used nearest-neighbour + 2-opt (not exhaustive).');
  }

  const sim = simulateOrder(stops, bestOrder, travelMinutes, dayStartMin, dayEndMin, waitPenalty);
  return {
    stops: sim.planned,
    totalTravelMin: sim.totalTravel,
    totalWaitMin: sim.totalWait,
    feasible: sim.feasible,
    warnings: dedupe([...warnings, ...sim.warnings]),
    transportMode,
    usedEstimateMatrix: false,
  };
}

function dedupe(list: string[]): string[] {
  return [...new Set(list)];
}

export function resolveTransportMode(
  preferred: string | null | undefined,
  fallback: TransportModeName = DEFAULT_TRANSPORT_MODE
): TransportModeName {
  if (preferred && (TRANSPORT_MODES as string[]).includes(preferred)) {
    return preferred as TransportModeName;
  }
  return fallback;
}

/** Only modes leaving stops that have a successor contribute to the trip. */
export function routeModeLabel(stops: DayStop[], plan: DayRoutePlan): string {
  const byId = new Map(stops.map(stop => [stop.id, stop]));
  const modes = new Set(plan.stops.slice(0, -1).map((planned, index) => {
    const from = byId.get(planned.id);
    const kind = from && transferMinutes(from, plan.stops[index + 1]) != null ? from.travelKind : null;
    return kind || from?.outboundMode || plan.transportMode;
  }));
  return modes.size > 1 ? 'Mixed transport' : [...modes][0] ?? plan.transportMode;
}
