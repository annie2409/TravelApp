import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { legMinutes, scheduledGap, withTravelModes } from '../src/lib/legMinutes.ts';
import { tripEvents } from '../src/lib/tripEvents.ts';
import { tripHandbook } from '../src/lib/tripHandbook.ts';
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
assert.equal(scheduledGap(from, to), 15);
assert.equal(scheduledGap(from, { ...to, startTime: '14:30' }), -15);
assert.equal(scheduledGap(from, { ...to, timeZone: 'Europe/London' }), null);
assert.equal(scheduledGap({ ...from, endTime: '00:20' }, to), null);
assert.equal(scheduledGap({ ...from, endTime: null }, to), null);
const { events } = tripEvents({ startDate: '2027-02-01' }, [to, from]);
assert.equal(events.length, 3);
assert.equal(events[1].title, 'Drive from Waterfall to Pond');
assert.equal(new Date(events[1].start).toISOString(), '2027-02-01T05:45:00.000Z');
assert.equal(events[1].end, events[2].start);
const located = withTravelModes([
  { ...from, transportMode: null, lat: 0, lng: 0 },
  { ...to, lat: 0, lng: 0.01 },
  { ...to, id: 'c', order: 2, title: 'Lunch', lat: 0, lng: 0.02, startTime: '16:45', endTime: '17:30' },
], 'Cycling');
const routed = tripEvents({ startDate: '2027-02-01' }, located, undefined, legMinutes);
assert.equal(routed.gaps, 0);
assert.equal(routed.events[1].title, 'Cycle from Waterfall to Pond');
assert.equal(routed.events[1].end - routed.events[1].start, 4 * 60000);
assert.equal(routed.events[3].title, 'Drive from Pond to Lunch');
assert.equal(routed.events[3].end - routed.events[3].start, 2 * 60000);
const rail = { ...from, travelKind: 'Train', travelMinutes: 7, travelToId: to.id };
const custom = tripEvents({ startDate: '2027-02-01' }, [rail, to]);
assert.equal(custom.events[1].title, 'Take a train from Waterfall to Pond');
assert.equal(custom.events[1].end - custom.events[1].start, 7 * 60000);
assert.equal(tripEvents({ startDate: '2027-02-01' }, [{ ...rail, travelMinutes: 0 }, to]).legs, 0);
const handbook = tripHandbook({ name: 'Road trip' }, [rail, to]);
assert.match(handbook, /Train · 7 min/);
assert.match(handbook, /Waterfall/);
assert.match(handbook, /45 min stay/);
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
