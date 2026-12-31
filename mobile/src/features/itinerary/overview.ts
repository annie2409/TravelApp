import { formatDisplayDate, isValidYmd } from '../../lib/datetime/wallClock.ts';
import { dayOverview, formatMinutes } from '../../lib/dayOverview.ts';
import type { TransportModeName } from '../../lib/dayRoutePlanner';
import type { ItineraryItem, ItineraryItemInput } from '../../types/itinerary';

export type DayGroup = readonly [day: number, stops: ItineraryItem[]];
export type Summary = ReturnType<typeof dayOverview> & { stops: number; legs: number };

export function overviewRoutes(groups: DayGroup[], defaultMode: TransportModeName) {
  const totals: Summary = { stops: 0, legs: 0, visits: 0, travel: 0, unknownVisits: 0, unknownLegs: 0 };
  const routes = groups.map(([day, items]) => {
    const summary = {
      ...dayOverview(items, defaultMode), stops: items.length, legs: Math.max(0, items.length - 1),
    };
    totals.stops += summary.stops;
    totals.legs += summary.legs;
    totals.visits += summary.visits;
    totals.travel += summary.travel;
    totals.unknownVisits += summary.unknownVisits;
    totals.unknownLegs += summary.unknownLegs;
    return { day, items, summary };
  });
  return { totals, routes };
}

export function duration(value: number, unknown: number, count: number, estimate = false) {
  if (!count) return '—';
  if (unknown === count) return 'TBD';
  return (estimate ? '≈ ' : '') + formatMinutes(value) + (unknown ? ' · ' + unknown + ' missing' : '');
}

export function overviewDates(startDate?: string | null, endDate?: string | null) {
  const start = startDate?.slice(0, 10);
  const end = endDate?.slice(0, 10);
  const from = isValidYmd(start) ? formatDisplayDate(start) : '';
  const to = isValidYmd(end) ? formatDisplayDate(end) : '';
  if (start && end && from && to && start <= end) {
    return {
      dates: start === end ? from : from + ' – ' + to,
      days: (Date.parse(end) - Date.parse(start)) / 86400000 + 1,
    };
  }
  const dates = from && !to ? 'From ' + from : to && !from ? 'Until ' + to : 'Dates not set';
  return { dates, days: null };
}

export function nextDayOrder(items: readonly ItineraryItem[], day: number) {
  return items.reduce((next, item) => item.dayIndex === day ? Math.max(next, item.order + 1) : next, 0);
}

// Copy only the visit. Outgoing transport and custom transfers belong to the original stop.
export function duplicateActivity(item: ItineraryItem, items: readonly ItineraryItem[]): ItineraryItemInput {
  return {
    tripId: item.tripId, dayIndex: item.dayIndex, date: item.date,
    order: nextDayOrder(items, item.dayIndex), title: item.title + ' (Copy)',
    location: item.location, lat: item.lat, lng: item.lng, placeId: item.placeId,
    startTime: item.startTime ?? undefined, endTime: item.endTime ?? undefined,
    timeZone: item.timeZone, timeZoneManual: item.timeZoneManual ?? false,
    category: item.category || 'Attraction', status: item.status || 'Planned',
    notes: item.notes ?? undefined, budget: item.budget ?? null, budgetCurrency: item.budgetCurrency ?? null,
  };
}
