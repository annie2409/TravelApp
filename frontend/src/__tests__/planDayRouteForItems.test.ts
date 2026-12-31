import { planDayRouteForItems, planToItemUpdates } from '@/lib/services/planDayRouteForItems';
import type { ItineraryItem } from '@/types';

const base: ItineraryItem = {
  id: 'a', tripId: 'trip', dayIndex: 0, order: 0, title: 'Hotel', lat: 0, lng: 0,
  createdById: 'user', createdAt: '', updatedAt: '',
  createdBy: { id: 'user', name: 'Traveler', email: 'traveler@example.test' },
};
const stops = [base, { ...base, id: 'b', title: 'Museum', order: 1, lng: 0.1 }];
const args = { dayIndex: 0, tripStartDate: '2027-02-01', places: [], items: stops };

it('uses the selected trip mode even if an earlier session set a day preference', async () => {
  const key = 'wandersync:trip:trip:day:0:transportMode';
  sessionStorage.setItem(key, 'Cycling');
  try {
    const { plan, modeLabel } = await planDayRouteForItems({ ...args, defaultMode: 'Walking' });
    expect(modeLabel).toBe('Walking');
    expect(plan.totalTravelMin).toBe(139);
    expect(planToItemUpdates(plan, 0, []).times[1]).toEqual({
      id: 'b', startTime: '12:19', endTime: '13:19',
    });
  } finally {
    sessionStorage.removeItem(key);
  }
});

it('routes with the mode leaving a stop and only updates times when it moves', async () => {
  const items = [base, { ...stops[1], transportMode: 'Driving' }];
  const { plan, modeLabel } = await planDayRouteForItems({ ...args, items, defaultMode: 'Walking' });
  expect(modeLabel).toBe('Driving');
  expect(plan.totalTravelMin).toBe(22);
  expect(planToItemUpdates(plan, 0, []).times).toEqual([
    { id: 'b', startTime: '09:00', endTime: '10:00' },
    { id: 'a', startTime: '10:22', endTime: '11:22' },
  ]);
  expect(items[1].transportMode).toBe('Driving');
});

it('labels a mixed day using the actual departure modes', async () => {
  const items = [...stops, { ...base, id: 'c', order: 2, lng: 0.2, transportMode: 'Driving' }];
  const { plan, modeLabel } = await planDayRouteForItems({ ...args, items, defaultMode: 'Walking' });
  expect(plan.totalTravelMin).toBe(161);
  expect(modeLabel).toBe('Mixed transport');
});

it('preserves the order and times of stops without coordinates after the route', async () => {
  const items = [
    { ...base, id: 'c', order: -1, lat: null, startTime: '08:00' },
    ...stops,
    { ...base, id: 'd', order: 2, lng: null, startTime: '13:00' },
  ];
  const { plan, skippedWithoutCoords } = await planDayRouteForItems({ ...args, items });
  const { reorder, times } = planToItemUpdates(plan, 0, skippedWithoutCoords);
  expect(reorder.map(row => row.id)).toEqual(['a', 'b', 'c', 'd']);
  expect(times.map(row => row.id)).toEqual(['a', 'b']);
});

it('checks a repeated Google ID once for the actual visit date and reports closures', async () => {
  const items = stops.map(item => ({ ...item, dayIndex: 1, placeId: 'ChIJGallery' }));
  const loadHours = jest.fn(async () => ({
    hours: { ChIJGallery: { current: { '2027-02-02': [] } } }, limited: false,
  }));
  const { plan } = await planDayRouteForItems({ ...args, dayIndex: 1, items, loadHours });
  expect(loadHours).toHaveBeenCalledTimes(1);
  expect(loadHours).toHaveBeenCalledWith(['ChIJGallery']);
  expect(plan.stops.every(stop => stop.hoursViolation)).toBe(true);
  expect(plan.warnings).toContain('Opening hours from Google Maps.');
});

it('skips external lookups without a visit date or when saved hours exist', async () => {
  const items = stops.map(item => ({ ...item, placeId: 'ChIJGallery' }));
  const loadHours = jest.fn();
  const undated = await planDayRouteForItems({ ...args, items, tripStartDate: null, loadHours });
  expect(undated.plan.feasible).toBe(true);
  const places = [{ id: 'gallery', googlePlaceId: 'ChIJGallery',
    openingHours: [{ weekday: 'mon', open: '11:00', close: '18:00' }] }];
  const saved = await planDayRouteForItems({ ...args, items, places, loadHours });
  expect(saved.plan.stops[0].startMin).toBe(11 * 60);
  expect(loadHours).not.toHaveBeenCalled();
});
