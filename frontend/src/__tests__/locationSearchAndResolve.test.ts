/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { GET as autocompleteGet } from '@/app/api/places/autocomplete/route';
import { POST as resolvePost } from '@/app/api/places/resolve/route';
import {
  clearLocationSearchCaches,
  enrichParsedGoogleMapsPlace,
  parsePhotonResults,
  searchOpenStreetMapLocations,
} from '@/lib/locationSearch';
import { parseGoogleMapsUrl } from '@/lib/placeParser';

const originalFetch = global.fetch;

beforeEach(() => {
  clearLocationSearchCaches();
  jest.restoreAllMocks();
});

afterAll(() => {
  global.fetch = originalFetch;
});

const sydneyFeature = {
  geometry: { coordinates: [151.2152967, -33.8567844] },
  properties: {
    osm_type: 'W',
    osm_id: 101,
    name: 'Sydney Opera House',
    street: 'Bennelong Point',
    city: 'Sydney',
    state: 'New South Wales',
    country: 'Australia',
  },
};

describe('locationSearch & server Places routes', () => {
  it('normalizes Photon features without inventing Google Place IDs', () => {
    const results = parsePhotonResults({
      features: [
        sydneyFeature,
        sydneyFeature,
        { geometry: { coordinates: [999, NaN] }, properties: { name: 'Bad' } },
      ],
    });
    expect(results).toEqual([
      {
        id: 'osm:W:101',
        name: 'Sydney Opera House',
        address:
          'Sydney Opera House, Bennelong Point, Sydney, New South Wales, Australia',
        lat: -33.8567844,
        lng: 151.2152967,
        placeId: '',
        source: 'osm',
      },
    ]);
  });

  it('falls back to Nominatim when Photon returns an error', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            osm_type: 'way',
            osm_id: 55,
            lat: '48.85837',
            lon: '2.29448',
            name: 'Eiffel Tower',
            display_name:
              'Eiffel Tower, Avenue Anatole France, Paris, France',
            address: {
              road: 'Avenue Anatole France',
              city: 'Paris',
              country: 'France',
            },
          },
        ],
      }) as unknown as typeof fetch;

    const results = await searchOpenStreetMapLocations('Eiffel Tower', {
      isServer: true,
    });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      name: 'Eiffel Tower',
      address: 'Eiffel Tower, Avenue Anatole France, Paris, France',
      lat: 48.85837,
      lng: 2.29448,
      placeId: '',
    });
  });

  it('enriches parsed Google Maps place URLs with reverse-geocoded street addresses', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        features: [
          {
            geometry: { coordinates: [151.2152967, -33.8567844] },
            properties: {
              osm_type: 'W',
              osm_id: 202,
              name: 'Joan Sutherland Theatre',
              street: 'Bennelong Point',
              city: 'Sydney',
              country: 'Australia',
            },
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const parsed = parseGoogleMapsUrl(
      'https://www.google.com/maps/place/Sydney+Opera+House/@-33.8567844,151.2152967,17z/data=!4m2!3m1!1sChIJ3S-JXmauEmsRUcIaWtf4MzE'
    );
    const enriched = await enrichParsedGoogleMapsPlace(parsed, { isServer: true });
    expect(enriched).toMatchObject({
      name: 'Sydney Opera House',
      address: 'Sydney Opera House, Bennelong Point, Sydney, Australia',
      lat: -33.8567844,
      lng: 151.2152967,
      placeId: 'ChIJ3S-JXmauEmsRUcIaWtf4MzE',
    });
  });

  it('serves /api/places/autocomplete with caching and clean results', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ features: [sydneyFeature] }),
    }) as unknown as typeof fetch;

    const req = new NextRequest(
      'http://localhost:3000/api/places/autocomplete?q=Sydney%20Opera'
    );
    const res = await autocompleteGet(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results[0]).toMatchObject({
      name: 'Sydney Opera House',
      lat: -33.8567844,
      lng: 151.2152967,
    });
  });

  it('expands shortened maps.app.goo.gl links in /api/places/resolve and blocks non-Google redirect hosts', async () => {
    global.fetch = jest
      .fn()
      // Hop 1: maps.app.goo.gl -> 302 redirect to full Google Maps place URL
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          location:
            'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z/data=!3m1!4b1!4m6!3m5!1sChIJLU7jZClu5kcR4PcOOO6p3I0!8m2!3d48.8583701!4d2.2944813',
        }),
      })
      // Hop 2: full URL returns 200
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ 'content-type': 'text/html' }),
        text: async () => '<html></html>',
      })
      // Reverse geocode
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          features: [
            {
              geometry: { coordinates: [2.2944813, 48.8583701] },
              properties: {
                osm_type: 'W',
                osm_id: 501,
                name: 'Eiffel Tower',
                street: '5 Avenue Anatole France',
                city: 'Paris',
                country: 'France',
              },
            },
          ],
        }),
      }) as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3000/api/places/resolve', {
      method: 'POST',
      body: JSON.stringify({ input: 'https://maps.app.goo.gl/eiffelShort123' }),
    });
    const res = await resolvePost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.place).toEqual({
      id: 'gpid:ChIJLU7jZClu5kcR4PcOOO6p3I0',
      name: 'Eiffel Tower',
      address: 'Eiffel Tower, 5 Avenue Anatole France, Paris, France',
      lat: 48.8583701,
      lng: 2.2944813,
      placeId: 'ChIJLU7jZClu5kcR4PcOOO6p3I0',
      source: 'google',
    });

    // SSRF check: redirect to private IP / non-Google host is rejected
    global.fetch = jest.fn().mockResolvedValueOnce({
      status: 302,
      ok: false,
      headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
    }) as unknown as typeof fetch;

    const evilReq = new NextRequest('http://localhost:3000/api/places/resolve', {
      method: 'POST',
      body: JSON.stringify({ input: 'https://maps.app.goo.gl/evilRedirect' }),
    });
    const evilRes = await resolvePost(evilReq);
    expect(evilRes.status).toBe(502);
  });
});
