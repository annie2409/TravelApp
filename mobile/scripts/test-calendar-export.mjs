import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tripEvents } from '../src/lib/tripEvents.ts';
import { copyCalendar } from '../src/lib/copyCalendar.ts';

const source = readFileSync('src/lib/tripEvents.ts', 'utf8');
for (const file of ['../packages/shared/src/tripEvents.ts', '../frontend/src/lib/tripEvents.ts']) {
  assert.equal(readFileSync(file, 'utf8'), source);
}
const from = {
  id: 'a', title: 'Waterfall', dayIndex: 0, order: 0,
  startTime: '14:00', endTime: '14:45', transportMode: 'Driving',
  timeZone: 'Asia/Tokyo', timeZoneManual: true,
};
const to = { ...from, id: 'b', order: 1, title: 'Pond', startTime: '15:00', endTime: '16:00' };
const { events } = tripEvents({ startDate: '2027-02-01' }, [to, from]);
assert.equal(events.length, 3);
assert.equal(events[1].title, 'Drive from Waterfall to Pond');
assert.equal(new Date(events[1].start).toISOString(), '2027-02-01T05:45:00.000Z');
assert.equal(events[1].end, events[2].start);
const saved = [];
let fail = true;
const target = {
  listEvents: async () => saved,
  async createEvent(entry) {
    if (fail && entry.title === 'Pond') throw Error('Interrupted');
    saved.push(entry);
  },
};
assert.deepEqual(await copyCalendar(events, target), { added: 2, skipped: 0, failed: 1 });
fail = false;
assert.deepEqual(await copyCalendar(events, target), { added: 1, skipped: 2, failed: 0 });
assert.deepEqual(await copyCalendar(events, target), { added: 0, skipped: 3, failed: 0 });
assert.equal(saved.length, 3);
assert.throws(() => tripEvents({}, [from]));
console.log('Calendar export, retry and mirror checks passed.');
