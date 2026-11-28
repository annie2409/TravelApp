import type { MapPinCandidate } from './types';

/**
 * Stub trip id for the standalone demo route (`/map/demo`).
 * Real trips feed itinerary/place pins via TripMapPanel.
 */
export const STUB_TRIP_ID = 'demo';

/** Sample Tokyo day-1 loop — read-only demo pins for the native map shell. */
export const STUB_TRIP_PINS: MapPinCandidate[] = [
  {
    id: 'stub-1',
    title: 'Senso-ji Temple',
    location: 'Asakusa, Tokyo',
    lat: 35.7148,
    lng: 139.7967,
    dayIndex: 0,
    order: 0,
    category: 'Attraction',
    startTime: '09:00',
    endTime: '10:30',
    status: 'Planned',
  },
  {
    id: 'stub-2',
    title: 'Nakamise Street lunch',
    location: 'Asakusa, Tokyo',
    lat: 35.7117,
    lng: 139.7948,
    dayIndex: 0,
    order: 1,
    category: 'Food',
    startTime: '11:00',
    endTime: '12:00',
    status: 'Planned',
  },
  {
    id: 'stub-3',
    title: 'teamLab Planets',
    location: 'Toyosu, Tokyo',
    lat: 35.649,
    lng: 139.7895,
    dayIndex: 0,
    order: 2,
    category: 'Attraction',
    startTime: '14:00',
    endTime: '16:00',
    status: 'Booked',
  },
  {
    id: 'stub-4',
    title: 'Hotel check-in',
    location: 'Shibuya, Tokyo',
    lat: 35.6595,
    lng: 139.7005,
    dayIndex: 0,
    order: 3,
    category: 'Hotel',
    startTime: '17:00',
    endTime: null,
    status: 'Booked',
  },
];

/**
 * Resolve candidates for the map shell.
 * - Real itinerary rows win when provided.
 * - `demo` (or omitted items) falls back to stub pins until Trips wires data.
 * - Explicit empty array → empty map (trip has no locations yet).
 */
export function resolveMapCandidates(
  tripId: string,
  items?: MapPinCandidate[] | null
): { pins: MapPinCandidate[]; usingStub: boolean } {
  if (items && items.length > 0) {
    return { pins: items, usingStub: false };
  }
  if (items && items.length === 0 && tripId !== STUB_TRIP_ID) {
    return { pins: [], usingStub: false };
  }
  return { pins: STUB_TRIP_PINS, usingStub: true };
}
