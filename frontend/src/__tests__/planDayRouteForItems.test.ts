import { planDayRouteForItems, planToItemUpdates } from '@/lib/services/planDayRouteForItems';
import type { ItineraryItem } from '@/types';

jest.mock('@/lib/api', () => ({ placesApi: { list: async () => ({ data: [] }) } }));

const base: ItineraryItem = {
  id: 'a', tripId: 'trip', dayIndex: 0, order: 0, title: 'Hotel', lat: 0, lng: 0,
  createdById: 'user', createdAt: '', updatedAt: '',
  createdBy: { id: 'user', name: 'Traveler', email: 'traveler@example.test' },
};
const stops = [base, { ...base, id: 'b', title: 'Museum', order: 1, lng: 0.1 }];
const args = { dayIndex: 0, tripStartDate: new Date(2027, 1, 1), items: stops };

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
