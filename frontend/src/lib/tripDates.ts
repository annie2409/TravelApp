import { addCalendarDaysYmd, extractYmd } from './googleCalendar';

export type TripDates = { startDate?: string | null; endDate?: string | null };
export function tripDateRange(trip?: TripDates | null) {
  const start = extractYmd(trip?.startDate);
  const end = extractYmd(trip?.endDate);
  return start && end && start <= end ? { start, end, days: dateDayIndex(start, end) + 1 } : null;
}
export function dateDayIndex(start: string, date: string) {
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000);
}
export function activityDateError(trip: TripDates | null | undefined, date: string) {
  if (!trip) return '';
  const range = tripDateRange(trip);
  if (!range) return date ? 'Set the trip dates before scheduling an activity.' : '';
  if (extractYmd(date) !== date || date < range.start || date > range.end) {
    return 'Choose an activity date within the trip dates (' + range.start + ' to ' + range.end + ').';
  }
  return '';
}
export function dateForTripDay(trip: TripDates | null | undefined, dayIndex: number) {
  const range = tripDateRange(trip);
  return range && dayIndex >= 0 && dayIndex < range.days ? addCalendarDaysYmd(range.start, dayIndex) : '';
}
export function nextDayOrder(items: { dayIndex: number; order: number; id: string }[], dayIndex: number, excludeId?: string) {
  return items.reduce((next, item) => item.dayIndex === dayIndex && item.id !== excludeId ? Math.max(next, item.order + 1) : next, 0);
}
