import { parseTripStartLocal } from '../components/itinerary/ItineraryPanel';

describe('parseTripStartLocal', () => {
  it('parses date-only ISO as local midnight', () => {
    const d = parseTripStartLocal('2026-04-01');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(3);
    expect(d.getDate()).toBe(1);
    expect(d.getHours()).toBe(0);
  });

  it('uses the date portion of a full ISO timestamp', () => {
    const d = parseTripStartLocal('2026-07-15T00:00:00.000Z');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(6);
    expect(d.getDate()).toBe(15);
  });

  it('falls back to today when missing', () => {
    const before = new Date();
    const d = parseTripStartLocal(null);
    expect(d.getFullYear()).toBe(before.getFullYear());
    expect(d.getMonth()).toBe(before.getMonth());
    expect(d.getDate()).toBe(before.getDate());
  });
});
