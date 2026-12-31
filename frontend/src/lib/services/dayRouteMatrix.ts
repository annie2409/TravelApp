import { calculateTravelRoute } from '@/lib/services/routingService';
import {
  buildHaversineMatrix, transferMinutes,
  type DayStop,
  type TransportModeName,
  TRANSPORT_MODES,
} from '@/lib/services/dayRoutePlanner';

export interface MatrixResult {
  matrix: number[][];
  usedEstimate: boolean;
  modeUsed: TransportModeName;
  notes: string[];
}

/** Bound Directions fan-out across all days of one map action. */
export function createTravelMatrixBuilder() {
  let remaining = 56; // All directed pairs for eight stops.
  const deadline = Date.now() + 8000;

  return async function build(
    stops: DayStop[],
    preferred: TransportModeName,
    departure?: Date | null
  ): Promise<MatrixResult> {
    // Keep a same-mode estimate for every pair, even if a lookup fails.
    const matrix = buildHaversineMatrix(stops, preferred);
    const count = stops.length * (stops.length - 1);
    let exact = 0;
    if (count <= remaining && typeof window !== 'undefined' && window.google?.maps?.DirectionsService) {
      remaining -= count;
      const pairs = stops.flatMap((_, i) => stops.map((_, j) => ({ i, j })).filter(pair => pair.j !== i));
      let timeout: ReturnType<typeof setTimeout>;
      const expired = new Promise<null>(resolve => {
        timeout = setTimeout(() => resolve(null), Math.max(0, deadline - Date.now()));
      });
      async function worker() {
        while (pairs.length && Date.now() < deadline) {
          const { i, j } = pairs.pop()!;
          if (transferMinutes(stops[i], stops[j]) != null) {
            exact++;
            continue;
          }
          const mode = stops[i].outboundMode ?? preferred;
          const route = await Promise.race([
            calculateTravelRoute(stops[i], stops[j], mode, departure).catch(() => null),
            expired,
          ]);
          if (route && !route.unavailable && route.durationMinutes != null) {
            matrix[i][j] = route.durationMinutes;
            if (!route.isFallbackEstimate) exact++;
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(count, 4) }, worker));
      clearTimeout(timeout!);
    }
    return {
      matrix,
      usedEstimate: exact < count,
      modeUsed: preferred,
      notes: exact < count ? ['Some travel times use distance estimates.'] : [],
    };
  };
}

export function buildTravelMatrix(
  stops: DayStop[], preferred: TransportModeName, departure?: Date | null
) {
  return createTravelMatrixBuilder()(stops, preferred, departure);
}

export function isTransportMode(value: string): value is TransportModeName {
  return (TRANSPORT_MODES as string[]).includes(value);
}
