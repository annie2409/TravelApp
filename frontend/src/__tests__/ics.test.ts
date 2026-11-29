import { buildTripIcs, toIcsDate, toIcsLocalDateTime, tripIcsFilename } from '../lib/ics';
import type { ItineraryItem, Trip } from '../types';

const owner = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  avatar: null,
};

const trip: Trip = {
  id: 'trip-1',
  name: 'Tokyo Spring!',
  description: null,
  destination: 'Tokyo',
  startDate: '2026-04-01',
  endDate: '2026-04-05',
  coverImage: null,
  inviteCode: 'ABC123',
  ownerId: 'user-1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner,
  members: [],
};

const baseItem = {
  tripId: 'trip-1',
  createdById: 'user-1',
  location: null,
  lat: null,
  lng: null,
  placeId: null,
  date: null,
  notes: null,
  category: 'Attraction',
  status: 'Planned',
  budget: 0,
  transportMode: null,
  order: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  createdBy: {
    id: 'user-1',
    name: 'Alice',
    email: 'alice@example.com',
    avatar: null,
  },
} as const;

describe('ics helpers', () => {
  it('formats local ICS timestamps', () => {
    const d = new Date(2026, 3, 1, 9, 30, 0);
    expect(toIcsLocalDateTime(d)).toBe('20260401T093000');
    expect(toIcsDate(d)).toBe('20260401');
  });

  it('builds timed and all-day events with escaped text', () => {
    const items: ItineraryItem[] = [
      {
        ...baseItem,
        id: 'item-1',
        title: 'Lunch; ramen, spicy',
        location: 'Shibuya, Tokyo',
        notes: 'Line 1\nLine 2',
        startTime: '12:00',
        endTime: '13:30',
        dayIndex: 0,
        order: 0,
      },
      {
        ...baseItem,
        id: 'item-2',
        title: 'Free day',
        startTime: null,
        endTime: null,
        dayIndex: 1,
        order: 0,
        category: 'Other',
      },
    ];

    const ics = buildTripIcs(trip, items, {
      now: new Date(2026, 0, 15, 8, 0, 0),
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('X-WR-CALNAME:Tokyo Spring!');
    expect(ics).toContain('SUMMARY:Lunch\\; ramen\\, spicy');
    expect(ics).toContain('LOCATION:Shibuya\\, Tokyo');
    expect(ics).toContain('DESCRIPTION:Line 1\\nLine 2');
    expect(ics).toContain('DTSTART:20260401T120000');
    expect(ics).toContain('DTEND:20260401T133000');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260402');
    expect(ics).toContain('DTEND;VALUE=DATE:20260403');
    expect(ics).toContain('UID:item-1@wandersync');
    expect(ics.endsWith('\r\n')).toBe(true);
  });

  it('defaults missing end time to one hour', () => {
    const items: ItineraryItem[] = [
      {
        ...baseItem,
        id: 'item-3',
        title: 'Museum',
        startTime: '10:00',
        endTime: null,
        dayIndex: 0,
      },
    ];
    const ics = buildTripIcs(trip, items, {
      now: new Date(2026, 0, 15, 8, 0, 0),
    });
    expect(ics).toContain('DTSTART:20260401T100000');
    expect(ics).toContain('DTEND:20260401T110000');
  });

  it('builds a safe download filename', () => {
    expect(tripIcsFilename(trip)).toBe('tokyo-spring-2026-04-01.ics');
  });
});
