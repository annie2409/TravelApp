import { addCalendarDaysYmd, extractYmd, type GoogleCalendarActivityInput } from './googleCalendar.ts';
import { resolveActivityTimeZone } from './activityTimeZone.ts';
import { formatMinutes, stayMinutes } from './dayOverview.ts';
import { legMinutes, scheduledGap } from './legMinutes.ts';
import { resolveTransportMode, transferMinutes, type Transfer } from './services/dayRoutePlanner.ts';

type Stop = GoogleCalendarActivityInput & Transfer & {
  id: string; title: string; order: number; dayIndex: number; transportMode?: string | null;
};
type Plan = {
  name: string; destination?: string | null; startDate?: string | null;
  endDate?: string | null; defaultTransportMode?: string | null;
};

function escape(value?: string | null) {
  return (value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function connection(from: Stop, to: Stop, trip: Plan) {
  const mode = resolveTransportMode(from.transportMode, resolveTransportMode(trip.defaultTransportMode));
  const manual = transferMinutes(from, to);
  const minutes = legMinutes(from, to, mode);
  const gap = scheduledGap(from, to);
  const name = manual != null && from.travelKind ? from.travelKind : mode;
  const time = minutes != null ? (manual == null ? '≈ ' : '') + formatMinutes(minutes)
    : gap != null && gap > 0 ? formatMinutes(gap) + ' gap' : 'Time unavailable';
  return `<aside>${escape(name)} · ${time}</aside>`;
}

/** Self-contained print document. Only include trip, schedule, place and note text. */
export function tripHandbook(trip: Plan, activities: readonly Stop[]) {
  const days = new Map<number, Stop[]>();
  for (const item of [...activities].sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order)) {
    const day = days.get(item.dayIndex) ?? [];
    day.push(item);
    days.set(item.dayIndex, day);
  }
  const start = extractYmd(trip.startDate);
  const dates = [start, extractYmd(trip.endDate)].filter(Boolean).join(' – ');
  const pages = [...days].map(([index, items]) => {
    const date = start ? addCalendarDaysYmd(start, index) : extractYmd(items[0].date);
    const stops = items.map((item, i) => {
      const times = [item.startTime, item.endTime].filter(Boolean).join(' – ');
      const stay = stayMinutes(item);
      const zone = times ? resolveActivityTimeZone(item).timeZone : '';
      return `<article>
        <div class="time">${escape(times || 'Time TBD')}${stay ? ' · ' + formatMinutes(stay) + ' stay' : ''} <small>${escape(zone)}</small></div>
        <h3>${i + 1}. ${escape(item.title)}</h3>
        ${item.location ? '<div>' + escape(item.location) + '</div>' : ''}
        ${item.notes ? '<p>' + escape(item.notes) + '</p>' : ''}
      </article>${items[i + 1] ? connection(item, items[i + 1], trip) : ''}`;
    });
    return `<section><h2>Day ${index + 1} <small>${date || ''}</small></h2>${stops.join('')}</section>`;
  });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>${escape(trip.name)}</title><style>
    @page { margin: 15mm; }
    body { margin: 0 auto; max-width: 760px; color: #1e2d2b; font: 11pt/1.45 system-ui, sans-serif; overflow-wrap: anywhere; }
    h1,h2,h3,p { margin: 0; }
    header { border-bottom: 3px solid #28625b; padding: 12px 0 18px; }
    header,h2,aside { break-after: avoid; }
    h1 { font-size: 23pt; line-height: 1.2; margin-bottom: 6px; }
    h2 { color: #245e55; margin: 20px 0 8px; font-size: 17pt; }
    h3 { font-size: 13pt; margin: 3px 0; }
    small { font-size: 10pt; font-weight: 400; color: #536663; margin-left: 6px; }
    section + section { break-before: page; }
    article { break-inside: avoid; border: 1px solid #bdceca; border-radius: 10px; padding: 10px 14px; }
    .time { font-weight: 600; color: #245e55; font-variant-numeric: tabular-nums; }
    p { white-space: pre-wrap; margin-top: 5px; }
    aside { border-left: 2px dashed #819d97; padding: 7px 12px; margin-left: 16px; color: #385853; }
    </style></head><body><header><h1>${escape(trip.name)}</h1>${escape([trip.destination, dates].filter(Boolean).join(' · '))}</header>
    ${pages.join('')}</body></html>`;
}
