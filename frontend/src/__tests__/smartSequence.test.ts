import { buildTravelMatrix } from '@/lib/services/dayRouteMatrix';
import { windowsForWeekday, windowsFromGooglePeriods, type DayStop } from '@/lib/services/dayRoutePlanner';
import { calculateTravelRoute } from '@/lib/services/routingService';
import { planSmartSequence, sequenceDays, type SequenceOptions } from '@/lib/services/smartSequence';

jest.mock('@/lib/services/routingService', () => ({ calculateTravelRoute: jest.fn() }));

const day = [
  { id: 'a', title: 'Park', lat: 0, lng: 0, dayIndex: 0, order: 0 },
  { id: 'b', title: 'Museum', lat: 0, lng: 0.1, dayIndex: 0, order: 2, placeId: 'ChIJGallery' },
  { id: 'c', title: 'Viewpoint', lat: 0, lng: 0.04, dayIndex: 0, order: 3 },
];

const options: SequenceOptions = {
  places: [], tripStartDate: '2027-02-01T00:00:00Z', dayMode: () => null, tripMode: null,
};

it('sorts mapped stops within each day, preserving unmapped slots and skipping singletons', async () => {
  const missing = { ...day[0], lat: null, order: 1, id: 'note' };
  const other = day.map(item => ({ ...item, dayIndex: 1, id: item.id + '2' }));
  const items = [...day, missing, ...other, { ...day[0], dayIndex: 2, id: 'solo' }];
  const { updates, undo, message } = await planSmartSequence(sequenceDays(items), options);
  expect(updates.map(s => s.id)).toEqual(['a', 'note', 'c', 'b', 'a2', 'c2', 'b2']);
  expect(undo.map(s => s.id)).toEqual(['a', 'note', 'b', 'c', 'a2', 'b2', 'c2']);
  expect(updates.map(s => s.order)).toEqual(undo.map(s => s.order));
  expect(updates.map(s => s.dayIndex)).toEqual([0, 0, 0, 0, 1, 1, 1]);
  expect(sequenceDays(items, 1)).toEqual([other]);
  expect(sequenceDays(items, 2)).toEqual([]);
  expect(message).toMatch(/Hours unavailable for 6 stops/);
  expect(message).toMatch(/distance estimates/);
});

it('routes by outbound stop, then day, trip, and Driving, including asymmetric travel times', async () => {
  const items = [{ ...day[0], transportMode: 'Walking' }, day[1]];
  const { updates } = await planSmartSequence([items], options);
  expect(updates.map(s => s.id)).toEqual(['b', 'a']);
  const modes: string[][] = [];
  const opts: SequenceOptions = {
    ...options,
    travelMatrix: async stops => {
      modes.push(stops.map(s => s.outboundMode!));
      return { matrix: [[0, 5], [6, 0]], usedEstimate: false };
    },
  };
  await planSmartSequence([items], opts);
  await planSmartSequence([items], { ...opts, tripMode: 'Cycling' });
  await planSmartSequence([items], { ...opts, tripMode: 'Cycling', dayMode: () => 'Public Transport' });
  expect(modes).toEqual([['Walking', 'Driving'], ['Walking', 'Cycling'], ['Walking', 'Public Transport']]);
});

it('fits an entire visit before closing, with local weekday and split hours', async () => {
  const loadHours = jest.fn();
  const result = await planSmartSequence([day.slice(0, 2)], {
    ...options, loadHours,
    places: [{ id: 'lib', googlePlaceId: 'ChIJGallery', openingHours: [
      { weekday: 'mon', open: '09:00', close: '10:00' },
      { weekday: 'mon', open: '13:00', close: '13:45' },
    ] }],
  });
  expect(result.updates.map(s => s.id)).toEqual(['b', 'a']);
  expect(loadHours).not.toHaveBeenCalled();
});

it('does not borrow hours from a different Google place in the same building', async () => {
  const loadHours = jest.fn().mockResolvedValue(undefined);
  const result = await planSmartSequence([day], {
    ...options, loadHours,
    places: [{ id: 'library', googlePlaceId: 'cafe', lat: 0, lng: 0.1,
      openingHours: [{ weekday: 'tue', open: '09:00', close: '14:00' }] }],
  });
  expect(loadHours).toHaveBeenCalledWith(['ChIJGallery']);
  expect(result.message).not.toContain('closed');
});

it('keeps a closed day unchanged and looks up hours on the actual day of the trip', async () => {
  const loadHours = jest.fn().mockResolvedValue({
    hours: { ChIJGallery: { current: { '2027-02-02': [] } } }, limited: false,
  });
  const tuesday = day.map(item => ({ ...item, dayIndex: 1 }));
  const result = await planSmartSequence([tuesday], { ...options, loadHours });
  expect(loadHours).toHaveBeenCalledWith(['ChIJGallery']);
  expect(result.updates).toEqual([]);
  expect(result.message).toContain('Day 2 unchanged. Museum is closed');
  const undated = await planSmartSequence([day], { ...options, tripStartDate: null, loadHours });
  expect(loadHours).toHaveBeenCalledTimes(1);
  expect(undated.message).toContain('Hours unavailable');
});

it('observes saved appointments and refuses an impossible visit without mutating activities', async () => {
  const timed = [{ ...day[0], startTime: '11:00' }, { ...day[1], startTime: '09:30', endTime: '10:15' }];
  const result = await planSmartSequence([timed], options);
  expect(result.updates).toEqual([{ id: 'b', dayIndex: 0, order: 0 }, { id: 'a', dayIndex: 0, order: 2 }]);
  const overlap = [{ ...timed[0], startTime: '10:10' }, timed[1]];
  expect((await planSmartSequence([overlap], options)).updates).toEqual([]);
  expect(timed[0].startTime).toBe('11:00');
});

it('handles overnight carry, Saturday wrap and an always-open Google schedule', () => {
  const periods = [{ weekday: 'sat', open: '22:00', close: '11:00' }];
  expect(windowsForWeekday(periods, 'sat')).toEqual([{ openMin: 1320, closeMin: 1440 }]);
  expect(windowsForWeekday(periods, 'sun')).toEqual([{ openMin: 0, closeMin: 660 }]);
  const google = [{ open: { day: 6, hours: 22 }, close: { day: 0, hours: 11 } }];
  expect(windowsFromGooglePeriods(google, 0)).toEqual([{ openMin: 0, closeMin: 660 }]);
  expect(windowsFromGooglePeriods(google, 1)).toEqual([]);
  expect(windowsFromGooglePeriods([{ open: { day: 0, hours: 0 } }], 4)).toEqual([{ openMin: 0, closeMin: 1440 }]);
});

it('uses routed minutes where available and estimates a failed leg in its own mode', async () => {
  const before = window.google;
  Object.assign(window, { google: { maps: { DirectionsService: jest.fn() } } });
  try {
    jest.mocked(calculateTravelRoute).mockImplementation(async (from, to, mode) => {
      if (mode === 'Walking') throw new Error('Unavailable');
      return {
        durationMinutes: 37, unavailable: false, isFallbackEstimate: false,
        transportMode: 'Driving', googleMode: 'DRIVING', distance: null,
        googleMapsUrl: '', summary: null, duration: null,
      };
    });
    const stops: DayStop[] = [{ ...day[0], outboundMode: 'Walking' }, day[1]];
    const result = await buildTravelMatrix(stops, 'Driving');
    expect(result.matrix).toEqual([[0, 139], [37, 0]]);
    expect(result.usedEstimate).toBe(true);
    expect(calculateTravelRoute).toHaveBeenCalledTimes(2);
  } finally {
    Object.assign(window, { google: before });
  }
});
