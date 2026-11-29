import {
  planDayRoute,
  buildHaversineMatrix,
  windowsForWeekday,
  minutesToTime,
  timeToMinutes,
  pickPreferredMode,
  estimateTravelMinutes,
  type DayStop,
} from '../lib/services/dayRoutePlanner';

describe('dayRoutePlanner', () => {
  const tokyoStops: DayStop[] = [
    { id: 'a', title: 'Shibuya', lat: 35.6595, lng: 139.7004, dwellMinutes: 60 },
    { id: 'b', title: 'Shinjuku', lat: 35.6896, lng: 139.7006, dwellMinutes: 60 },
    { id: 'c', title: 'Asakusa', lat: 35.7148, lng: 139.7967, dwellMinutes: 60 },
  ];

  it('parses and formats times', () => {
    expect(timeToMinutes('09:30')).toBe(9 * 60 + 30);
    expect(minutesToTime(9 * 60 + 30)).toBe('09:30');
  });

  it('builds weekday opening windows', () => {
    const windows = windowsForWeekday(
      [
        { weekday: 'mon', open: '10:00', close: '18:00' },
        { weekday: 'tue', open: '09:00', close: '17:00' },
      ],
      'mon'
    );
    expect(windows).toEqual([{ openMin: 600, closeMin: 1080 }]);
  });

  it('picks mode from day override then trip default then items', () => {
    expect(
      pickPreferredMode({
        dayOverride: 'Driving',
        tripDefault: 'Walking',
        itemModes: ['Cycling'],
      })
    ).toBe('Driving');
    expect(
      pickPreferredMode({
        tripDefault: 'Public Transport',
        itemModes: ['Walking', 'Walking'],
      })
    ).toBe('Public Transport');
    expect(pickPreferredMode({ itemModes: ['Cycling', 'Cycling', 'Walking'] })).toBe('Cycling');
    expect(pickPreferredMode({})).toBe('Walking');
  });

  it('orders stops to reduce travel vs reversed geographic order', () => {
    const matrix = buildHaversineMatrix(tokyoStops, 'Walking');
    const plan = planDayRoute(tokyoStops, {
      travelMinutes: matrix,
      transportMode: 'Walking',
    });
    expect(plan.stops).toHaveLength(3);
    expect(plan.totalTravelMin).toBeGreaterThan(0);

    // Reversed east-west jump (Asakusa → Shibuya → Shinjuku style) should not beat planned travel much
    const badOrderTravel =
      estimateTravelMinutes(tokyoStops[2], tokyoStops[0], 'Walking') +
      estimateTravelMinutes(tokyoStops[0], tokyoStops[1], 'Walking');
    expect(plan.totalTravelMin).toBeLessThanOrEqual(badOrderTravel);
  });

  it('respects opening hours as a hard constraint when possible', () => {
    const stops: DayStop[] = [
      {
        id: 'museum',
        title: 'Museum',
        lat: 35.71,
        lng: 139.77,
        dwellMinutes: 90,
        windows: [{ openMin: 10 * 60, closeMin: 12 * 60 }],
        hoursKnown: true,
      },
      {
        id: 'cafe',
        title: 'Cafe',
        lat: 35.712,
        lng: 139.772,
        dwellMinutes: 45,
        windows: [{ openMin: 8 * 60, closeMin: 22 * 60 }],
        hoursKnown: true,
      },
    ];
    const matrix = buildHaversineMatrix(stops, 'Walking');
    const plan = planDayRoute(stops, {
      travelMinutes: matrix,
      transportMode: 'Walking',
      dayStartMin: 8 * 60,
      dayEndMin: 21 * 60,
    });
    // Cafe first (opens early), museum second within 10–12 window
    expect(plan.stops[0].id).toBe('cafe');
    expect(plan.stops[1].id).toBe('museum');
    expect(plan.stops[1].startMin).toBeGreaterThanOrEqual(10 * 60);
    expect(plan.stops[1].endMin).toBeLessThanOrEqual(12 * 60);
    expect(plan.feasible).toBe(true);
  });

  it('is deterministic for the same inputs', () => {
    const matrix = buildHaversineMatrix(tokyoStops, 'Driving');
    const a = planDayRoute(tokyoStops, { travelMinutes: matrix, transportMode: 'Driving' });
    const b = planDayRoute(tokyoStops, { travelMinutes: matrix, transportMode: 'Driving' });
    expect(a.stops.map((s) => s.id)).toEqual(b.stops.map((s) => s.id));
    expect(a.totalTravelMin).toBe(b.totalTravelMin);
  });
});
