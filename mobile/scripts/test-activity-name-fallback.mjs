/**
 * Executable tests for cross-platform activity name -> location fallback
 * and mobile Add/Edit Activity submission normalization.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(root, '..', 'frontend');

const mobileParserUrl = pathToFileURL(
  path.join(root, 'src/lib/placeParser.ts')
).href;
const webParserUrl = pathToFileURL(
  path.join(webRoot, 'src/lib/placeParser.ts')
).href;
const mobileActivityFormUrl = pathToFileURL(
  path.join(root, 'src/features/itinerary/activityForm.ts')
).href;

const mobileParser = await import(mobileParserUrl);
const webParser = await import(webParserUrl);
const { prepareMobileActivitySubmission } = await import(mobileActivityFormUrl);

// 1. Cross-platform 1:1 parity between web and mobile helpers
assert.equal(
  mobileParser.ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE,
  webParser.ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE
);

const locationSamples = [
  'Shibuya Sky',
  'Tsukiji Outer Market, Chuo City, Tokyo',
  '123, Main St',
  '123, Main St, Sydney',
  '2-3-1, Asakusa, Taito City, Tokyo',
  '12A, Baker Street, London',
  '7-Eleven, Shibuya, Tokyo',
  'Pier 39, San Francisco',
  '48.8584, 2.2945 (Eiffel Tower)',
  '-33.8568, 151.2153',
  'https://www.google.com/maps/place/Senso-ji+Temple/@35.7148,139.7967,17z',
  '   ',
  ', , ',
];

for (const sample of locationSamples) {
  assert.equal(
    mobileParser.extractPrimaryLocationName(sample),
    webParser.extractPrimaryLocationName(sample),
    `extractPrimaryLocationName parity mismatch for ${JSON.stringify(sample)}`
  );
}

const titleCases = [
  {
    input: { title: 'Morning Matcha', location: 'Uji, Kyoto' },
    expected: 'Morning Matcha',
  },
  {
    input: {
      title: '',
      location: 'Tsukiji Outer Market, Chuo City, Tokyo',
    },
    expected: 'Tsukiji Outer Market',
  },
  {
    input: {
      title: '   ',
      location: 'Shibuya Sky',
    },
    expected: 'Shibuya Sky',
  },
  {
    input: {
      title: '',
      location: '123, Main St',
    },
    expected: '123 Main St',
  },
  {
    input: {
      title: '   ',
      location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
      selectedPlace: {
        name: 'Senso-ji Temple',
        location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
      },
    },
    expected: 'Senso-ji Temple',
  },
  {
    input: {
      title: '',
      location: 'Ichiran Shibuya, Jinnan, Shibuya, Tokyo',
      selectedPlace: {
        name: 'Senso-ji Temple',
        location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
      },
    },
    expected: 'Ichiran Shibuya',
  },
  {
    input: {
      title: '',
      location: 'https://maps.app.goo.gl/sensojiShort',
      resolvedLinkName: 'Senso-ji Temple',
    },
    expected: 'Senso-ji Temple',
  },
  {
    input: {
      title: '  ',
      location: '  ',
    },
    expected: '',
  },
];

for (const { input, expected } of titleCases) {
  const mobileActual = mobileParser.resolveActivityTitle(input);
  const webActual = webParser.resolveActivityTitle(input);
  assert.equal(mobileActual, expected);
  assert.equal(webActual, expected);
}

// 2. Mobile form submission helper tests
const baseValues = {
  editing: false,
  title: '',
  location: '',
  lat: null,
  lng: null,
  placeId: '',
  selectedPlace: null,
  date: '2026-04-01',
  startTime: '09:00',
  endTime: '11:00',
  notes: '',
  category: 'Attraction',
  status: 'Planned',
  budget: 0,
};

// 2a. Both empty -> clean validation error without calling resolver
let resolverCalls = 0;
const bothEmpty = await prepareMobileActivitySubmission(
  { ...baseValues, title: '  ', location: '   ' },
  async () => {
    resolverCalls += 1;
    return null;
  }
);
assert.equal(bothEmpty.error, 'Enter an activity name or a location.');
assert.equal(resolverCalls, 0);

// 2b. Manual location with blank Activity Name -> uses primary location name & backfills coords
const manualWithCoords = await prepareMobileActivitySubmission(
  {
    ...baseValues,
    title: '',
    location: 'Tsukiji Outer Market, Chuo City, Tokyo',
  },
  async () => ({
    placeId: 'ChIJtsukiji',
    name: 'Some Nearby Area',
    address: 'Chuo City, Tokyo, Japan',
    lat: 35.6655,
    lng: 139.7707,
  })
);
assert.equal(manualWithCoords.error, undefined);
assert.equal(manualWithCoords.payload?.title, 'Tsukiji Outer Market');
assert.equal(
  manualWithCoords.payload?.location,
  'Tsukiji Outer Market, Chuo City, Tokyo'
);
assert.equal(manualWithCoords.payload?.lat, 35.6655);
assert.equal(manualWithCoords.payload?.lng, 139.7707);

// 2c. Manual street-number address when offline (resolver returns null) -> still succeeds!
const offlineStreetAddress = await prepareMobileActivitySubmission(
  {
    ...baseValues,
    title: '   ',
    location: '123, Main St, Sydney',
  },
  async () => null
);
assert.equal(offlineStreetAddress.error, undefined);
assert.equal(offlineStreetAddress.payload?.title, '123 Main St');
assert.equal(offlineStreetAddress.payload?.location, '123, Main St, Sydney');

// 2d. Autocomplete selection followed by clearing Activity Name -> keeps structured place name
const selectedClearedTitle = await prepareMobileActivitySubmission(
  {
    ...baseValues,
    title: '  ',
    location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
    lat: 35.7148,
    lng: 139.7967,
    placeId: 'ChIJsensoji',
    selectedPlace: {
      name: 'Senso-ji Temple',
      location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
    },
  },
  async () => {
    throw new Error('Should not re-resolve when lat/lng already present');
  }
);
assert.equal(selectedClearedTitle.error, undefined);
assert.equal(selectedClearedTitle.payload?.title, 'Senso-ji Temple');
assert.equal(
  selectedClearedTitle.payload?.location,
  '2-3-1 Asakusa, Taito City, Tokyo, Japan'
);

// 2e. Google Maps link submitted directly with blank Activity Name -> resolves structured name & human address
const mapsLinkSubmitted = await prepareMobileActivitySubmission(
  {
    ...baseValues,
    title: '',
    location: 'https://maps.app.goo.gl/ichiranShibuya',
  },
  async () => ({
    placeId: 'ChIJichiran',
    name: 'Ichiran Shibuya',
    address: 'Ichiran Shibuya, 1-22-7 Jinnan, Shibuya, Tokyo',
    lat: 35.661,
    lng: 139.701,
    source: 'google',
  })
);
assert.equal(mapsLinkSubmitted.error, undefined);
assert.equal(mapsLinkSubmitted.payload?.title, 'Ichiran Shibuya');
assert.equal(
  mapsLinkSubmitted.payload?.location,
  'Ichiran Shibuya, 1-22-7 Jinnan, Shibuya, Tokyo'
);

// 3. UI contract check on ItemFormModal.tsx and VotingPanel.tsx
const itemModalSrc = fs.readFileSync(
  path.join(root, 'src/features/itinerary/ItemFormModal.tsx'),
  'utf8'
);
const votingPanelSrc = fs.readFileSync(
  path.join(root, 'src/features/voting/VotingPanel.tsx'),
  'utf8'
);
assert(
  itemModalSrc.includes('prepareMobileActivitySubmission'),
  'ItemFormModal must delegate submission normalization to prepareMobileActivitySubmission'
);
assert(
  !itemModalSrc.includes('Title *') && !itemModalSrc.includes('Title is required'),
  'ItemFormModal must not block location-only activities with hard Title * / Title is required'
);
assert(
  itemModalSrc.includes('label="Activity Name"') &&
    !itemModalSrc.includes('Optional with location') &&
    !itemModalSrc.includes('Defaults to location name'),
  'ItemFormModal must keep Activity Name label clean without Optional with location clutter'
);
assert(
  !votingPanelSrc.includes('Optional with location') &&
    !votingPanelSrc.includes('Defaults to location name'),
  'Mobile VotingPanel must keep Name label clean without Optional with location clutter'
);

console.log('ok - activity name -> location fallback & parity verified');
