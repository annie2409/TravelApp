const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidYmd(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function isValidHm(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

/**
 * Construct a local Date at 12:00 noon for native date pickers so calendar
 * day selection never shifts across UTC or DST midnight boundaries.
 */
export function parseYmdToLocalPickerDate(
  ymd?: string | null,
  fallbackYmd?: string | null
): Date {
  const candidate =
    (ymd && isValidYmd(ymd.slice(0, 10)) ? ymd.slice(0, 10) : null) ??
    (fallbackYmd && isValidYmd(fallbackYmd.slice(0, 10))
      ? fallbackYmd.slice(0, 10)
      : null);

  if (candidate) {
    const [y, m, d] = candidate.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
    0,
    0,
    0
  );
}

export function parseYmdBoundDate(
  ymd?: string | null,
  bound: 'min' | 'max' = 'min'
): Date | undefined {
  if (!ymd) return undefined;
  const clean = ymd.slice(0, 10);
  if (!isValidYmd(clean)) return undefined;
  const [y, m, d] = clean.split('-').map(Number);
  return bound === 'min'
    ? new Date(y, m - 1, d, 0, 0, 0, 0)
    : new Date(y, m - 1, d, 23, 59, 59, 999);
}

export function formatPickerDateToYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}`;
}

export function parseHmToLocalPickerDate(
  hm?: string | null,
  defaultHour = 9,
  defaultMinute = 0
): Date {
  if (hm && isValidHm(hm)) {
    const [h, m] = hm.trim().split(':').map(Number);
    return new Date(2000, 0, 1, h, m, 0, 0);
  }
  return new Date(2000, 0, 1, defaultHour, defaultMinute, 0, 0);
}

export function formatPickerDateToHm(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatDisplayDate(ymd?: string | null): string {
  if (!ymd) return '';
  const clean = ymd.slice(0, 10);
  if (!isValidYmd(clean)) return ymd;
  const [y, m, d] = clean.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = SHORT_WEEKDAYS[utc.getUTCDay()];
  const month = SHORT_MONTHS[m - 1];
  return `${weekday}, ${month} ${d}, ${y}`;
}

export function formatDisplayTime(hm?: string | null): string {
  if (!hm) return '';
  if (!isValidHm(hm)) return hm;
  const [rawH, rawM] = hm.trim().split(':').map(Number);
  const period = rawH >= 12 ? 'PM' : 'AM';
  const hour12 = rawH % 12 === 0 ? 12 : rawH % 12;
  return `${hour12}:${pad2(rawM)} ${period}`;
}

export function addDaysToYmd(ymd: string, days: number): string {
  if (!isValidYmd(ymd)) return ymd;
  const [y, m, d] = ymd.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(
    utc.getUTCDate()
  )}`;
}

export function formatTripDayHeading(startDate: string | null | undefined, dayIndex: number): string {
  const label = `Day ${dayIndex + 1}`;
  const start = startDate?.slice(0, 10);
  if (!start || !isValidYmd(start)) return label;
  const [year, month, day] = addDaysToYmd(start, dayIndex).split('-');
  return `${label}: ${Number(day)} ${SHORT_MONTHS[Number(month) - 1]} ${year}`;
}
