import { tripHandbook } from '@/lib/tripHandbook';
import { buildHaversineMatrix, planDayRoute, routeModeLabel, transferPatch } from '@/lib/services/dayRoutePlanner';
import { dayOverview, formatMinutes, stayMinutes } from '@/lib/dayOverview';

const a = { id: 'a', dayIndex: 0, order: 0, startTime: '23:50', endTime: '00:20', lat: 0, lng: 0 };
const b = { id: 'b', dayIndex: 0, order: 1, lat: 0, lng: 0.01 };
const c = { id: 'c', dayIndex: 0, order: 2 };

it('adds overnight stays, distinguishes partial days and skips overnight travel', () => {
  expect(stayMinutes(a)).toBe(30);
  expect(stayMinutes({ startTime: '10:00', endTime: '10:00' })).toBeNull();
  expect(formatMinutes(135)).toBe('2h 15m');
  expect(dayOverview([b, a, c, { ...a, dayIndex: 1 }], 'Cycling')).toEqual({
    visits: 60, travel: 4, unknownVisits: 2, unknownLegs: 1,
  });
  expect(dayOverview([{ ...a, transportMode: 'Walking' }, b], 'Cycling').travel).toBe(14);
});

it('only applies a timetable to its destination, even when the route changes', () => {
  const train = { ...a, title: 'Airport', ...transferPatch('b', '0', 'Train') };
  const other = { ...b, title: 'Other', id: 'x' };
  expect(dayOverview([train, b]).travel).toBe(0);
  expect(dayOverview([train, other]).travel).toBe(2);
  expect(buildHaversineMatrix([train, other, { ...b, title: 'Terminal' }], 'Driving')[0]).toEqual([0, 2, 0]);
  for (const value of ['-1', '', '0.1', '1441']) expect(transferPatch('b', value, 'Bus')).toBeNull();
});

it('preserves a long transfer even if reversing the journey seems shorter', () => {
  const stops = [
    { ...a, ...transferPatch('b', '180', 'Flight'), title: 'Airport' },
    { ...b, title: 'Arrival' },
  ];
  const plan = planDayRoute(stops, { travelMinutes: buildHaversineMatrix(stops, 'Driving') });
  expect(plan.stops.map(s => s.id)).toEqual(['a', 'b']);
  expect(plan.totalTravelMin).toBe(180);
  expect(routeModeLabel(stops, plan)).toBe('Flight');
});

it('prints a self-contained, escaped itinerary, omitting invite details and costs', () => {
  const first = { ...a, ...transferPatch('b', '90', 'Ferry'), title: 'Pier', notes: '<img src=x onerror=alert(1)>', budget: 41255 };
  const trip = { name: 'Tokyo & Fuji', startDate: '2027-02-12', inviteCode: 'secretInvite' };
  const html = tripHandbook(trip, [
    { ...b, title: 'Harbor' }, { ...c, dayIndex: 1, title: 'Island' }, first,
  ]);
  expect(html).toContain('Ferry · 1h 30m');
  expect(html).toContain('2027-02-13');
  expect(html).toContain('Tokyo &amp; Fuji');
  expect(html).toContain('&lt;img');
  expect(html.indexOf('Pier')).toBeLessThan(html.indexOf('Harbor'));
  expect(html).not.toMatch(/<img|secretInvite|41255/);
});
