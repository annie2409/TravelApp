/**
 * Executable checks for mobile itinerary place metadata.
 * Ensures mobile-created stops can preserve coordinates for maps and routing.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const helperPath = new URL('../src/lib/placeParser.ts', import.meta.url);
const {
  buildItineraryPlaceFields,
  parseGoogleMapsUrl,
} = await import(pathToFileURL(helperPath.pathname).href);

const parsed = parseGoogleMapsUrl(
  'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z'
);
assert.equal(parsed.kind, 'coords');
assert.equal(parsed.name, 'Eiffel Tower');
assert.equal(parsed.lat, 48.8583701);
assert.equal(parsed.lng, 2.2922926);

const fromMapsUrl = buildItineraryPlaceFields({
  location: 'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z',
  lat: '',
  lng: '',
  placeId: '',
});
assert.deepEqual(fromMapsUrl, {
  fields: {
    location:
      'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2922926,17z',
    lat: 48.8583701,
    lng: 2.2922926,
    placeId: undefined,
  },
});

const manual = buildItineraryPlaceFields({
  location: 'Eiffel Tower',
  lat: '48.8584',
  lng: '2.2945',
  placeId: 'ChIJLU7jZClu5kcR4PcOOO6p3I0',
});
assert.deepEqual(manual, {
  fields: {
    location: 'Eiffel Tower',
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

console.log('ok - itinerary place fields preserve coords and place IDs');
