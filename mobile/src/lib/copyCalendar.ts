import type { TripEvent } from './tripEvents.ts';

type Existing = { title: string; startDate: string | Date; endDate: string | Date };
type Entry = {
  title: string;
  startDate: Date;
  endDate: Date;
  timeZone: string;
  allDay: boolean;
  location?: string;
  notes?: string;
};

function key(event: Existing) {
  return JSON.stringify([event.title, +new Date(event.startDate), +new Date(event.endDate)]);
}

export async function copyCalendar(events: TripEvent[], target: {
  listEvents(start: Date, end: Date): Promise<Existing[]>;
  createEvent(event: Entry): Promise<unknown>;
}) {
  const result = { added: 0, skipped: 0, failed: 0 };
  if (!events.length) return result;
  const start = Math.min(...events.map(event => event.start));
  const end = Math.max(...events.map(event => event.end));
  const existing = new Set((await target.listEvents(new Date(start), new Date(end))).map(key));
  for (const event of events) {
    const entry = {
      title: event.title, startDate: new Date(event.start), endDate: new Date(event.end),
      timeZone: event.timeZone, allDay: event.allDay,
      location: event.location || undefined, notes: event.notes || undefined,
    };
    const id = key(entry);
    if (existing.has(id)) {
      result.skipped++;
      continue;
    }
    try {
      await target.createEvent(entry);
      existing.add(id);
      result.added++;
    } catch {
      result.failed++;
    }
  }
  return result;
}
