import { formatMinutes, stayMinutes } from './dayOverview.ts';
import { parseWallClockTime } from './googleCalendar.ts';

export const STAY_PRESETS = [15, 30, 60, 120];

/**
 * A null draft keeps the manually entered end. Only an explicit duration
 * follows changes to Start. Work in local clock minutes, independent of device zone.
 */
export function stayDuration(startTime: string, manualEnd: string, draft: string | null) {
  const start = parseWallClockTime(startTime);
  const minutes = draft === null ? stayMinutes({ startTime, endTime: manualEnd }) : Number(draft);
  const invalid = start && draft && (!/^\d+$/.test(draft) || !minutes || minutes >= 1440);
  const error = invalid ? 'Enter a whole number of minutes from 1 to 1439.' : '';
  const total = start && minutes && !invalid ? start.hours * 60 + start.minutes + minutes : null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const endTime = draft === null ? manualEnd : total == null ? ''
    : pad(Math.floor(total / 60) % 24) + ':' + pad(total % 60);
  const hint = total != null && minutes
    ? formatMinutes(minutes) + ' · Ends at ' + endTime.slice(0, 5) + (total >= 1440 ? ' the next day' : '')
    : '';
  return { endTime, value: draft ?? String(minutes ?? ''), error, hint };
}
