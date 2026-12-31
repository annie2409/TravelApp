/**
 * Executable checks for mobile itinerary & place metadata parsing,
 * Google Maps link expansion, autocomplete search, and clean UI forms.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const parserPath = pathToFileURL(path.join(root, 'src/lib/placeParser.ts')).href;
const searchPath = pathToFileURL(path.join(root, 'src/lib/locationSearch.ts')).href;

const {
  buildItineraryPlaceFields,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
} = await import(parserPath);

const {
  parsePhotonResults,
  resetMobileLocationSearchStateForTests,
  resolveMobilePlaceInput,
  searchLocations,
} = await import(searchPath);

const { inferCategory, groupPlaces, tripDays, filterSavedPlaces, savedActivityFields, savedPlaceLocation } =
  await import('../src/lib/placeGroups.ts');
assert.equal(inferCategory('Senso-ji', ['temple']), 'Attraction');
assert.equal(inferCategory('星光咖啡'), 'Café');
assert.equal(inferCategory('Grand Hotel'), 'Hotel');
assert.equal(inferCategory('Parkinson'), undefined);
assert.deepEqual(groupPlaces([{ name: 'Bistro' }, { name: 'Castle', category: 'Bar' }]).map((s) => s.group), ['Food']);
assert.deepEqual(tripDays('2026-04-01', '2026-04-03', [{ dayIndex: 5 }]), [0, 1, 2, 5]);

// An empty day and an overnight break add no legs. Missing estimates stay distinct from zero.
const { duplicateActivity, overviewDates, overviewRoutes, duration } = await import('../src/features/itinerary/overview.ts');
const first = { id: 'a', dayIndex: 0, order: 0, startTime: '10:00', endTime: '11:30', lat: 0, lng: 0 };
const { totals, routes } = overviewRoutes([
  [0, [first, { id: 'b', dayIndex: 0, order: 1 }]], [1, []],
  [2, [{ ...first, id: 'c', dayIndex: 2 }]],
], 'Walking');
assert.deepEqual(routes.map(route => route.day), [0, 1, 2]);
assert.deepEqual(totals, { stops: 3, legs: 1, visits: 180, unknownVisits: 1, travel: 0, unknownLegs: 1 });
assert.equal(duration(totals.visits, totals.unknownVisits, totals.stops), '3h · 1 missing');
assert.equal(duration(totals.travel, totals.unknownLegs, totals.legs, true), 'TBD');
assert.equal(duration(0, 0, 1, true), '≈ 0 min');
assert.equal(duration(0, 0, 0), '—');
assert.deepEqual(overviewDates(null, null), { dates: 'Dates not set', days: null });
assert.equal(overviewDates('2028-02-28', '2028-03-01').days, 3);
assert.equal(overviewDates('2028-02-28', '2028-02-28').dates, 'Mon, Feb 28, 2028');

// Appending a visit never carries a transfer to the original next stop or the original identity.
const visit = {
  tripId: 'trip', dayIndex: 2, date: '2028-03-01', title: 'Market', location: 'Old town', lat: 0, lng: 0,
  placeId: 'market', startTime: '09:00', endTime: '10:00', timeZone: 'Asia/Tokyo', timeZoneManual: true,
  notes: 'Bring cash', category: 'Shopping', status: 'Planned', budget: 0, budgetCurrency: 'JPY',
};
const source = { ...visit, id: 'stop', order: 2, createdById: 'user', transportMode: 'Walking',
  travelToId: 'next', travelKind: 'Train', travelMinutes: 8 };
const copy = duplicateActivity(source, [source, { dayIndex: 2, order: 7 }, { dayIndex: 3, order: 22 }]);
assert.deepEqual(copy, { ...visit, title: 'Market (Copy)', order: 8 });
const noBudget = duplicateActivity({ ...source, budget: null, budgetCurrency: null, timeZoneManual: false }, [source]);
assert.deepEqual([noBudget.budget, noBudget.budgetCurrency, noBudget.timeZoneManual], [null, null, false]);

// The trip shortlist is a subset of My Places. Only activity fields leave the library.
const cafe = { id: 'cafe', name: 'Kumo Coffee', address: 'Ginza, Tokyo', googlePlaceId: 'provider',
  lat: 0, lng: 139.76, notes: [{ body: 'Private plans' }], tags: ['personal'], userId: 'me' };
const hotel = { id: 'hotel', name: 'Bay Hotel', address: ' ' };
const library = [hotel, cafe];
const saved = new Set(['cafe']);
const { favoriteDraft, favoriteLookup } = await import('../src/features/itinerary/favorite.ts');
const draft = favoriteDraft({
  title: ' Breakfast ', location: ' Ginza, Tokyo ', placeId: 'provider', lat: 0, lng: 139.76, category: 'Food',
  notes: 'Do not save', budget: 1100, startTime: '10:00', tripId: 'trip', travelMinutes: 14,
});
assert.deepEqual(draft, {
  name: 'Breakfast', address: 'Ginza, Tokyo', googlePlaceId: 'provider', lat: 0, lng: 139.76, category: 'Food',
});
assert.equal(favoriteDraft({ title: 'Rest' }), null);
assert.equal(favoriteDraft({ title: 'Rest', lat: 91, lng: 20 }), null);
const venue = { userId: 'me', id: 'venue', name: 'Gallery', lat: 1, lng: 2 };
const lookup = favoriteLookup([cafe, venue, { ...cafe, id: 'foreign', userId: 'other' }], 'me');
assert.equal(lookup(draft), cafe);
assert.equal(lookup({ ...draft, googlePlaceId: 'cafe' }), cafe);
assert.equal(lookup({ name: '  GALLERY ', lat: 1, lng: 2 }), venue);
assert.equal(lookup({ name: 'Gallery', lat: 2, lng: 2 }), undefined);
assert.equal(favoriteLookup([cafe], 'other')(draft), undefined);

assert.deepEqual(filterSavedPlaces(library, saved, ''), [cafe]);
assert.deepEqual(filterSavedPlaces(library, saved, 'stay'), []);
assert.deepEqual(filterSavedPlaces(library, null, ' STAYS '), [hotel]);
assert.deepEqual(filterSavedPlaces(library, null, 'ginza'), [cafe]);
assert.deepEqual(savedActivityFields(cafe), {
  title: 'Kumo Coffee', location: 'Ginza, Tokyo', category: 'Food', lat: 0, lng: 139.76, placeId: 'provider',
});
assert.deepEqual(savedActivityFields(hotel, cafe.name, cafe.name), {
  title: 'Bay Hotel', location: 'Bay Hotel', category: 'Hotel', lat: undefined, lng: undefined, placeId: '',
});
assert.equal(savedActivityFields(cafe, 'Breakfast', hotel.name).title, 'Breakfast');

assert.deepEqual(filterSavedPlaces(library, null, 'private'), []);
assert.deepEqual(savedPlaceLocation(cafe), {
  name: 'Kumo Coffee', address: 'Ginza, Tokyo', placeId: 'provider', lat: 0, lng: 139.76,
});
assert.deepEqual(savedPlaceLocation(hotel), {
  name: 'Bay Hotel', address: 'Bay Hotel', placeId: '', lat: undefined, lng: undefined,
});

const { myMapsUrl, previewMapLink } = await import('../src/lib/mapImport.ts');
const collection = 'https://www.google.com/maps/d/viewer?mid=map1';
assert.equal(myMapsUrl('My stops\n' + collection), collection);
assert.equal(myMapsUrl('https://maps.app.goo.gl/abc'), undefined);
assert.equal(myMapsUrl('https://example.org/maps/d/viewer?mid=map1'), undefined);
const noLookup = async () => { throw new Error('Unexpected provider lookup'); };
assert.deepEqual(
  await previewMapLink('https://maps.apple.com/place?name=Old+Port&coordinate=0,-123&address=Pier+1', noLookup),
  { name: 'Old Port', address: 'Pier 1', lat: 0, lng: -123 }
);
assert.equal((await previewMapLink('Museum\nhttps://maps.apple/p/xyz', noLookup)).name, 'Museum');
assert.equal((await previewMapLink('https://www.openstreetmap.org/?mlat=51&mlon=1', noLookup)).lat, 51);
assert.equal(await previewMapLink('plain text', noLookup), null);
assert.equal((await previewMapLink('Cafe\nhttps://maps.app.goo.gl/abc', async () => null)).name, 'Cafe');

// 1. Full Google Maps place URL with exact !3d!4d pin coordinates & !1sChIJ Place ID
const fullParsed = parseGoogleMapsUrl(
  'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z/data=!3m1!4b1!4m6!3m5!1sChIJLU7jZClu5kcR4PcOOO6p3I0!8m2!3d48.8583701!4d2.2944813'
);
assert.equal(fullParsed.kind, 'placeId');
assert.equal(fullParsed.name, 'Eiffel Tower');
assert.equal(fullParsed.googlePlaceId, 'ChIJLU7jZClu5kcR4PcOOO6p3I0');
assert.equal(fullParsed.lat, 48.8583701);
assert.equal(fullParsed.lng, 2.2944813);
assert.equal(parseGoogleMapsUrl('https://maps.google.com/?q=place_id%3AChIJLU7jZClu5kcR4PcOOO6p3I0').googlePlaceId,
  fullParsed.googlePlaceId);
assert.equal(parseGoogleMapsUrl('https://www.google.com/maps/dir/?origin_place_id=ChIJ3S-JXmauEmsRUcIaWtf4MzE' +
  '&destination=Eiffel+Tower&destination_place_id=ChIJLU7jZClu5kcR4PcOOO6p3I0').googlePlaceId, fullParsed.googlePlaceId);

// 2. Short links (maps.app.goo.gl & goo.gl/maps) + share-sheet prefix title
const shortParsed = parseGoogleMapsUrl(
  'Sydney Opera House\nhttps://maps.app.goo.gl/abc123XYZ?g_st=ic'
);
assert.equal(shortParsed.kind, 'short');
assert.equal(shortParsed.name, 'Sydney Opera House');
assert.equal(shortParsed.shortUrl, 'https://maps.app.goo.gl/abc123XYZ?g_st=ic');
assert.equal(isGoogleMapsUrlInput('https://goo.gl/maps/test99'), true);
assert.equal(isGoogleMapsUrlInput('Eiffel Tower, Paris'), false);

// 3. buildItineraryPlaceFields converts raw Maps URLs to clean human-readable names while keeping coords
const fromMapsUrl = buildItineraryPlaceFields({
  location:
    'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z',
  lat: '',
  lng: '',
  placeId: '',
});
assert.deepEqual(fromMapsUrl, {
  fields: {
    location: 'Eiffel Tower',
    lat: 48.8583701,
    lng: 2.2922926,
    placeId: undefined,
  },
});

const manual = buildItineraryPlaceFields({
  location: 'Eiffel Tower, Paris',
  lat: 48.8584,
  lng: 2.2945,
  placeId: 'ChIJLU7jZClu5kcR4PcOOO6p3I0',
});
assert.deepEqual(manual, {
  fields: {
    location: 'Eiffel Tower, Paris',
    lat: 48.8584,
    lng: 2.2945,
    placeId: 'ChIJLU7jZClu5kcR4PcOOO6p3I0',
  },
});

assert.match(
  buildItineraryPlaceFields({
    location: 'Eiffel Tower',
    lat: '91',
    lng: '2.2945',
    placeId: '',
  }).error ?? '',
  /Latitude/
);

assert.match(
  buildItineraryPlaceFields({
    location: 'Eiffel Tower',
    lat: '48.8584',
    lng: '',
    placeId: '',
  }).error ?? '',
  /both latitude and longitude/
);

// 4. Autocomplete fallback when web proxy returns 404 -> direct Photon -> caching
const originalFetch = globalThis.fetch;
const prevOrigin = process.env.EXPO_PUBLIC_WEB_ORIGIN;
process.env.EXPO_PUBLIC_WEB_ORIGIN = 'https://staging.example.test';
resetMobileLocationSearchStateForTests();

let fetchCount = 0;
globalThis.fetch = async (url) => {
  fetchCount += 1;
  const href = String(url);
  if (href.startsWith('https://staging.example.test/api/places/autocomplete')) {
    return new Response('Not Found', { status: 404 });
  }
  if (href.startsWith('https://photon.komoot.io/api/')) {
    return Response.json({
      features: [
        {
          geometry: { coordinates: [108.224, 16.0685] },
          properties: {
            osm_type: 'R',
            osm_id: 1,
            name: 'Da Nang',
            country: 'Vietnam',
          },
        },
      ],
    });
  }
  throw new Error(`Unexpected fetch URL: ${href}`);
};

const searchRes1 = await searchLocations('Da Nang');
assert.equal(searchRes1.length, 1);
assert.equal(searchRes1[0].address, 'Da Nang, Vietnam');
assert.equal(searchRes1[0].lat, 16.0685);
assert.equal(searchRes1[0].lng, 108.224);
assert.equal(searchRes1[0].placeId, '');

// Cached second call does not trigger network
const countAfterFirst = fetchCount;
const searchRes2 = await searchLocations('Da Nang');
assert.equal(searchRes2.length, 1);
assert.equal(fetchCount, countAfterFirst);

// 5. Shortened Google Maps link expansion + reverse geocoding in resolveMobilePlaceInput
resetMobileLocationSearchStateForTests();
globalThis.fetch = async (url) => {
  const href = String(url);
  if (href.startsWith('https://staging.example.test/api/places/resolve')) {
    return new Response('Not Found', { status: 404 });
  }
  if (href.startsWith('https://maps.app.goo.gl/')) {
    const res = new Response('<html><meta property="og:title" content="Senso-ji · Google Maps"></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
    Object.defineProperty(res, 'url', {
      value:
        'https://www.google.com/maps/place/Senso-ji/@35.7147651,139.7966553,17z/data=!4m2!3m1!1sChIJ8T1GpMGOGGARYGSgpooDWw4',
    });
    return res;
  }
  if (href.startsWith('https://photon.komoot.io/reverse')) {
    return Response.json({
      features: [
        {
          geometry: { coordinates: [139.7966553, 35.7147651] },
          properties: {
            osm_type: 'W',
            osm_id: 99,
            osm_value: 'temple',
            name: 'Senso-ji',
            district: 'Asakusa',
            city: 'Tokyo',
            country: 'Japan',
          },
        },
      ],
    });
  }
  throw new Error(`Unexpected fetch URL: ${href}`);
};

const resolvedShort = await resolveMobilePlaceInput(
  'https://maps.app.goo.gl/sensojiShort'
);
assert.deepEqual(resolvedShort, {
  placeId: 'ChIJ8T1GpMGOGGARYGSgpooDWw4',
  name: 'Senso-ji',
  address: 'Senso-ji, Asakusa, Tokyo, Japan',
  lat: 35.7147651,
  lng: 139.7966553,
  types: ['temple'],
  source: 'google',
});

// 5b. Mobile SSRF guard: short link redirecting to a non-Google host is rejected
resetMobileLocationSearchStateForTests();
globalThis.fetch = async (url) => {
  const href = String(url);
  if (href.startsWith('https://staging.example.test/api/places/resolve')) {
    return new Response('Not Found', { status: 404 });
  }
  if (href.startsWith('https://maps.app.goo.gl/')) {
    const res = new Response('<html></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
    Object.defineProperty(res, 'url', {
      value: 'http://169.254.169.254/latest/meta-data/',
    });
    return res;
  }
  throw new Error(`Unexpected fetch URL: ${href}`);
};

const evilResolved = await resolveMobilePlaceInput(
  'https://maps.app.goo.gl/evilRedirect'
);
assert.equal(evilResolved, null);

// Restore globals
globalThis.fetch = originalFetch;
if (prevOrigin === undefined) {
  delete process.env.EXPO_PUBLIC_WEB_ORIGIN;
} else {
  process.env.EXPO_PUBLIC_WEB_ORIGIN = prevOrigin;
}

// 6. Verify all 5 mobile location surfaces use LocationSearch and expose zero raw lat/lng/placeId inputs
const surfaces = [
  'src/features/trips/CreateTripModal.tsx',
  'src/features/itinerary/ItemFormModal.tsx',
  'src/features/voting/VotingPanel.tsx',
  'src/features/places/AddPlaceModal.tsx',
  'src/features/places/PlaceDetailScreen.tsx',
];

for (const rel of surfaces) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  assert(
    src.includes('LocationSearch'),
    `${rel} must wire shared LocationSearch component`
  );
  assert(
    !/label=["'](?:Latitude|Longitude|Lat \(hint\)|Lng \(hint\)|Google Place ID)["']/i.test(
      src
    ),
    `${rel} must not expose raw Latitude, Longitude, or Google Place ID inputs`
  );
}

assert(
  parsePhotonResults({
    features: [{ geometry: { coordinates: [0, 0] }, properties: { name: 'Null Island' } }],
  })[0].lat === 0,
  'Zero coordinates must remain valid'
);

console.log('ok - mobile location search, Maps link resolution, and clean UI verified');

// Exercise the actual import and list adapters without writing to a user's library.
const { registerHooks } = await import('node:module');
const writes = [];
const existing = { id: 'known', name: 'My favorite gallery' };
const fresh = { id: 'new', name: 'Park' };
globalThis.tripImportDb = {
  async rpc(name, { payload }) {
    assert.equal(name, 'save_place');
    if (payload.googlePlaceId === 'gallery') return { error: { code: '23505' } };
    if (payload.name === 'Unavailable') return { error: { code: '42501' } };
    return { data: fresh.id };
  },
  from(table) {
    return {
      select: () => ({
        eq: (field, key) => ({
          single: async () => {
            if (field === 'dedupeKey') {
              assert.equal(key, 'gpid:gallery');
              return { data: existing };
            }
            assert.deepEqual([field, key], ['id', fresh.id]);
            return { data: fresh };
          },
        }),
      }),
      async upsert(rows, options) {
        assert.equal(options.ignoreDuplicates, true);
        writes.push([table, rows]);
        return { data: null };
      },
    };
  },
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === '@/lib/supabase') {
      return { shortCircuit: true, url: 'data:text/javascript,export const getSupabase = () => globalThis.tripImportDb' };
    }
    if (name === '@/lib/auth/session') {
      return { shortCircuit: true, url: 'data:text/javascript,export const fetchProfile = async () => ({})' };
    }
    if (name.startsWith('@/lib/')) return next(new URL('../src/' + name.slice(2) + '.ts', import.meta.url).href, context);
    return next(name, context);
  },
});
try {
  const { placesApi } = await import('../src/lib/api/places.ts');
  const { placeListsApi, tripListId } = await import('../src/lib/api/placeLists.ts');
  const duplicate = await placesApi.saveMapPlace({ ...draft, googlePlaceId: 'gallery' });
  assert.deepEqual(duplicate, { data: existing, existing: true });
  const shared = await placesApi.importUrl({
    url: 'https://maps.app.goo.gl/abc',
    preview: Promise.resolve({ name: 'Gallery', placeId: 'gallery', address: 'Sydney' }),
  });
  assert.deepEqual(shared.data, existing);
  const { data } = await placesApi.importBatch([
    { name: 'Gallery', googlePlaceId: 'gallery' }, { name: 'Park' }, { name: 'Unavailable' },
  ]);
  assert.deepEqual(data.created, [fresh]);
  assert.deepEqual(data.existing, [existing]);
  assert.deepEqual(data.failed.map(row => row.index), [2]);
  await placeListsApi.addToTrip('me', 'trip', [existing.id, fresh.id, existing.id]);
  const listId = tripListId('me', 'trip');
  assert.equal(writes[0][1].id, listId);
  assert.deepEqual(writes[1], ['place_list_items', [{ listId, placeId: 'known' }, { listId, placeId: 'new' }]]);
} finally {
  hooks.deregister();
  delete globalThis.tripImportDb;
}
console.log('ok - map imports reuse library places and batch private trip memberships');
