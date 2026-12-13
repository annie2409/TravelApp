import {
  resolveActivityTimeZone,
  type ResolvedActivityTimeZone,
} from './activityTimeZone.ts';

export interface GoogleCalendarActivityInput {
  title?: string | null;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  date?: string | null;
  dayIndex?: number | null;
  startTime?: string | null;
  endTime?: string | null;
  notes?: string | null;
  category?: string | null;
  status?: string | null;
  timeZone?: string | null;
  timeZoneManual?: boolean | null;
}

export interface GoogleCalendarExportOptions {
  tripName?: string | null;
  tripStartDate?: string | null;
  systemTimeZone?: string | null;
  todayYmd?: string | null;
}

export interface BuiltGoogleCalendarExport {
  url: string;
  dates: string;
  ctz: string;
  allDay: boolean;
  resolvedTimeZone: ResolvedActivityTimeZone;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function extractYmd(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function addCalendarDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(
    utc.getUTCDate()
  )}`;
}

function ymdToCompact(ymd: string): string {
  return ymd.replace(/-/g, '');
}

export function parseWallClockTime(
  value?: string | null
): { hours: number; minutes: number } | null {
  if (!value || typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

function resolveTodayYmd(timeZone: string, overrideToday?: string | null): string {
  const explicit = extractYmd(overrideToday);
  if (explicit) return explicit;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local Date getters below
  }
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
    now.getDate()
  )}`;
}

export function resolveActivityCalendarDateYmd(
  activity: Pick<GoogleCalendarActivityInput, 'date' | 'dayIndex'>,
  options: Pick<
    GoogleCalendarExportOptions,
    'tripStartDate' | 'todayYmd'
  > & { fallbackTimeZone: string }
): string {
  const directDate = extractYmd(activity.date);
  if (directDate) return directDate;

  const baseTripStart =
    extractYmd(options.tripStartDate) ??
    resolveTodayYmd(options.fallbackTimeZone, options.todayYmd);
  const offset = Math.max(0, Math.trunc(activity.dayIndex ?? 0));
  return addCalendarDaysYmd(baseTripStart, offset);
}

export function buildGoogleCalendarExport(
  activity: GoogleCalendarActivityInput,
  options: GoogleCalendarExportOptions = {}
): BuiltGoogleCalendarExport {
  const resolvedTimeZone = resolveActivityTimeZone({
    lat: activity.lat,
    lng: activity.lng,
    location: activity.location,
    timeZone: activity.timeZone,
    timeZoneManual: activity.timeZoneManual,
    systemTimeZone: options.systemTimeZone,
  });

  const ctz = resolvedTimeZone.timeZone;
  const startYmd = resolveActivityCalendarDateYmd(activity, {
    tripStartDate: options.tripStartDate,
    todayYmd: options.todayYmd,
    fallbackTimeZone: ctz,
  });

  const parsedStart = parseWallClockTime(activity.startTime);
  const parsedEnd = parseWallClockTime(activity.endTime);

  let dates: string;
  let allDay = false;

  if (!parsedStart) {
    allDay = true;
    const endYmd = addCalendarDaysYmd(startYmd, 1);
    dates = `${ymdToCompact(startYmd)}/${ymdToCompact(endYmd)}`;
  } else {
    const startMinutes = parsedStart.hours * 60 + parsedStart.minutes;
    let endYmd = startYmd;
    let endHours: number;
    let endMinutes: number;

    if (parsedEnd) {
      const candidateEndMinutes = parsedEnd.hours * 60 + parsedEnd.minutes;
      if (candidateEndMinutes > startMinutes) {
        endHours = parsedEnd.hours;
        endMinutes = parsedEnd.minutes;
      } else if (candidateEndMinutes < startMinutes) {
        endYmd = addCalendarDaysYmd(startYmd, 1);
        endHours = parsedEnd.hours;
        endMinutes = parsedEnd.minutes;
      } else {
        const plusHour = startMinutes + 60;
        endYmd = addCalendarDaysYmd(startYmd, Math.floor(plusHour / 1440));
        const rem = plusHour % 1440;
        endHours = Math.floor(rem / 60);
        endMinutes = rem % 60;
      }
    } else {
      const plusHour = startMinutes + 60;
      endYmd = addCalendarDaysYmd(startYmd, Math.floor(plusHour / 1440));
      const rem = plusHour % 1440;
      endHours = Math.floor(rem / 60);
      endMinutes = rem % 60;
    }

    const startStamp = `${ymdToCompact(startYmd)}T${pad2(
      parsedStart.hours
    )}${pad2(parsedStart.minutes)}00`;
    const endStamp = `${ymdToCompact(endYmd)}T${pad2(endHours)}${pad2(
      endMinutes
    )}00`;
    dates = `${startStamp}/${endStamp}`;
  }

  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', activity.title?.trim() || 'Activity');
  params.set('dates', dates);
  params.set('ctz', ctz);

  const loc = activity.location?.trim();
  if (loc) {
    params.set('location', loc);
  }

  const detailLines = [
    activity.notes?.trim() || null,
    options.tripName?.trim() ? `Trip: ${options.tripName.trim()}` : null,
    activity.category?.trim() ? `Category: ${activity.category.trim()}` : null,
    activity.status?.trim() ? `Status: ${activity.status.trim()}` : null,
  ].filter((line): line is string => Boolean(line));

  if (detailLines.length > 0) {
    params.set('details', detailLines.join('\n'));
  }

  return {
    url: `https://calendar.google.com/calendar/render?${params.toString()}`,
    dates,
    ctz,
    allDay,
    resolvedTimeZone,
  };
}

export function buildGoogleCalendarEventUrl(
  activity: GoogleCalendarActivityInput,
  options: GoogleCalendarExportOptions = {}
): string {
  return buildGoogleCalendarExport(activity, options).url;
}
