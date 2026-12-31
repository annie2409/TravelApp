import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planDayRouteForItems, planToItemUpdates } from '../src/lib/planDayRouteForItems.ts';
import { planSmartSequence, sequenceDays } from '../src/lib/smartSequence.ts';
import { candidatesFromItinerary, enrichCandidatesWithPlaces } from '../src/lib/maps/fromTripData.ts';
import { toMapPins } from '../src/lib/maps/region.ts';

for (const file of ['smartSequence.ts', 'dayRoutePlanner.ts', 'placeHours.ts']) {
  assert.equal(readFileSync('src/lib/' + file, 'utf8'), readFileSync('../frontend/src/lib/services/' + file, 'utf8'));
}

const candidates = candidatesFromItinerary([
  { id: 'a', title: 'Park', order: 0, dayIndex: 1, lat: 0, lng: 0, date: '2027-02-02', transportMode: 'Walking' },
  { id: 'b', title: 'Bakery', order: 1, dayIndex: 1, placeId: 'bakery' },
]);
const bakery = { id: 'bakery', lat: 0, lng: 0.05 };
const enriched = await enrichCandidatesWithPlaces(candidates, async () => bakery);
const days = sequenceDays(enriched);
const options = { places: [], tripMode: null };
const result = await planSmartSequence(days, options);
const reordered = enriched.map(item => ({ ...item, ...result.updates.find(row => row.id === item.id) }));
assert.deepEqual(toMapPins(reordered).map(pin => pin.id), ['b', 'a']);
assert.match(result.message, /distance estimates/);
assert.equal(enriched[0].transportMode, 'Walking');
const closed = await planSmartSequence(days, {
  ...options, places: [{ ...bakery, openingHours: [{ weekday: 'wed', open: '09:00', close: '12:00' }] }],
});
assert.deepEqual(closed.updates, []);
assert.match(closed.message, /Bakery is closed/);
// A short ride overrides a walking default; the planner can move it to the front.
const stops = [
  { id: 'one', lat: 0, lng: 0, dayIndex: 0, title: 'Shop', order: 0 },
  { id: 'two', lat: 0, lng: 0.1, dayIndex: 0, title: 'Hill', order: 1, transportMode: 'Driving' },
];
const { plan, modeLabel } = await planDayRouteForItems({ places: [], dayIndex: 0, items: stops, defaultMode: 'Walking' });
assert.equal(plan.totalTravelMin, 22);
assert.equal(modeLabel, 'Driving');
assert.deepEqual(plan.stops.map(stop => stop.id), ['two', 'one']);
assert.deepEqual(planToItemUpdates(plan, 0, []).times, [
  { id: 'two', startTime: '09:00', endTime: '10:00' },
  { id: 'one', startTime: '10:22', endTime: '11:22' },
]);
assert.equal((await planDayRouteForItems({ places: [],
  dayIndex: 0, items: stops.map(item => ({ ...item, transportMode: null })), defaultMode: 'Walking',
})).plan.totalTravelMin, 139);
console.log('Smart sequence, enriched map pins and planner parity passed.');

const venue = 'ChIJBakery';
const requests = [];
const checked = await planSmartSequence(days, {
  ...options, places: [{ ...bakery, googlePlaceId: venue }],
  loadHours: async ids => {
    requests.push(ids);
    return { hours: { [venue]: { current: { '2027-02-02': [] } } }, limited: false };
  },
});
assert.deepEqual(requests, [[venue]]);
assert.deepEqual(checked.updates, []);
assert.match(checked.message, /Bakery is closed/);
assert.match(checked.message, /Google Maps/);

const calendar = await planDayRouteForItems({
  items: stops.map(item => ({ ...item, placeId: venue, dayIndex: 1 })), dayIndex: 1,
  places: [], tripStartDate: '2027-02-01',
  loadHours: async ids => {
    assert.deepEqual(ids, [venue]);
    return { hours: { [venue]: { current: { '2027-02-02': [] } } }, limited: false };
  },
});
assert.equal(calendar.plan.feasible, false);
assert.ok(calendar.plan.stops.every(stop => stop.hoursViolation));
assert.ok(calendar.plan.warnings.includes('Opening hours from Google Maps.'));
