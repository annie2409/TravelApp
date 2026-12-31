/** @jest-environment node */
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/places/hours/route';
import { openingWindows } from '@/lib/placeHoursServer';
import { hoursOnDate, requestPlaceHours } from '@/lib/services/placeHours';
import { planSmartSequence } from '@/lib/services/smartSequence';

const id = 'ChIJGallery';
const other = 'ChIJLibrary';
const regularOpeningHours = { periods: [
  { open: { day: 1, hour: 9 }, close: { day: 1, hour: 10 } },
  { open: { day: 6, hour: 22 }, close: { day: 0, hour: 11, minute: 30 } },
] };
const originalFetch = global.fetch;
const originalEnv = process.env;
const mockFetch = jest.fn();
beforeEach(() => {
  process.env = { ...originalEnv,
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'publishable',
    PLACES_QUOTA_PROJECT: 'test-project', GOOGLE_MAPS_SERVER_API_KEY: '', GOOGLE_PLACES_SERVER_API_KEY: '',
  };
  global.fetch = mockFetch.mockReset();
});
afterEach(() => { global.fetch = originalFetch; process.env = originalEnv; });

const request = (placeIds: string[], token = 'Bearer session') => new NextRequest('https://app.test/api/places/hours', {
  method: 'POST', headers: { authorization: token }, body: JSON.stringify({ tripId: 'trip', placeIds }),
});

it('denies invalid requests and never calls Google when unauthenticated, unauthorized or out of quota', async () => {
  expect((await POST(request([id], ''))).status).toBe(401);
  expect((await POST(request(['../other']))).status).toBe(400);
  expect((await POST(request(Array(25).fill(id)))).status).toBe(400);
  expect(mockFetch).not.toHaveBeenCalled();
  mockFetch.mockResolvedValueOnce(new Response('', { status: 403 })).mockResolvedValueOnce(Response.json([]));
  expect((await POST(request([id]))).status).toBe(403);
  expect(await (await POST(request([id]))).json()).toEqual({ hours: {}, limited: true });
  expect(mockFetch).toHaveBeenCalledTimes(2);
  expect(mockFetch.mock.calls.every(([url]) => url.endsWith('/rpc/reserve_place_hours'))).toBe(true);
});

it('forwards only a reserved place ID, separates credentials and returns uncached time windows', async () => {
  mockFetch.mockResolvedValueOnce(Response.json([id]))
    .mockResolvedValueOnce(Response.json({ access_token: 'runtime' }))
    .mockResolvedValueOnce(Response.json({ regularOpeningHours }));
  const response = await POST(request([id, id, other]));
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  const result = await response.json();
  expect(result.limited).toBe(true);
  expect(result.hours[id].regular[0]).toEqual([{ openMin: 0, closeMin: 690 }]);
  expect(mockFetch).toHaveBeenCalledTimes(3);
  const [[,db], [,metadata], [url,google]] = mockFetch.mock.calls;
  expect(db.headers.authorization).toBe('Bearer session');
  expect(JSON.parse(db.body)).toEqual({ trip_id: 'trip', place_ids: [id, other] });
  expect(metadata.headers['Metadata-Flavor']).toBe('Google');
  expect(url).toBe('https://places.googleapis.com/v1/places/' + id);
  expect(google.headers.Authorization).toBe('Bearer runtime');
  expect(google.headers['X-Goog-User-Project']).toBe('test-project');
  expect(google.cache).toBe('no-store');
});

it('uses the venue’s next seven days for special closures and weekly hours for later dates', () => {
  const hours = openingWindows({
    regularOpeningHours, currentOpeningHours: { periods: [] }, utcOffsetMinutes: 660,
  }, Date.parse('2027-01-31T15:00Z'));
  expect(hoursOnDate(hours, new Date(2027, 1, 1))).toEqual([]);
  expect(hoursOnDate(hours, new Date(2027, 1, 8))).toEqual([{ openMin: 540, closeMin: 600 }]);
  expect(openingWindows({})).toBeUndefined();
  expect(openingWindows({ regularOpeningHours: { periods: [{ open: { day: 9 } }] } })).toBeUndefined();
  expect(openingWindows({ regularOpeningHours: { periods: [{ open: { day: 0 } }] } })?.regular?.[2])
    .toEqual([{ openMin: 0, closeMin: 1440 }]);
});

it('batches repeated visits once per action, plans around closing and does not retain the response', async () => {
  const days = [0, 7].map(dayIndex => [
    { dayIndex, id: 'park' + dayIndex, title: 'Park', order: 0, lat: 1, lng: 1 },
    { dayIndex, id: 'museum' + dayIndex, title: 'Museum', order: 1, lat: 1, lng: 1.01, placeId: id },
  ]);
  const options = { tripStartDate: '2027-02-01', places: [], tripMode: null, dayMode: () => null,
    loadHours: (ids: string[]) => requestPlaceHours('', 'trip', ids, 'session') };
  mockFetch.mockResolvedValueOnce(Response.json({ hours: { [id]: openingWindows({ regularOpeningHours }) } }));
  const result = await planSmartSequence(days, options);
  expect(result.updates.map(s => s.id)).toEqual(['museum0', 'park0', 'museum7', 'park7']);
  expect(result.message).toContain('Google Maps');
  expect(JSON.stringify(result)).not.toContain('openMin');
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ tripId: 'trip', placeIds: [id] });
  mockFetch.mockRejectedValueOnce(new Error('offline'));
  expect((await planSmartSequence(days, options)).message).toContain('Hours unavailable for 4 stops');
  expect(mockFetch).toHaveBeenCalledTimes(2);
});
