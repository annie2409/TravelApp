/**
 * Executable tests for mobile Google Maps route & Google My Maps (.kml) export helpers,
 * plus cross-platform parity with web `frontend/src/lib/googleMapsExport.ts`.
 */
import assert from 'node:assert/strict';
import { withTravelModes } from '../src/lib/legMinutes.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const mobileExportUrl = pathToFileURL(
  path.join(root, 'src/lib/googleMapsExport.ts')
).href;
const webExportUrl = pathToFileURL(
  path.join(root, '../frontend/src/lib/googleMapsExport.ts')
).href;

const mobileExport = await import(mobileExportUrl);
const webExport = await import(webExportUrl);

const trip = {
  id: 'trip-1',
  name: 'Kyoto & Osaka <Autumn>',
  destination: 'Kansai, Japan',
  startDate: '2026-11-10',
  endDate: '2026-11-14',
};

const sampleItems = [
  {
    id: 'i1',
    title: 'Fushimi Inari Taisha',
    location: 'Fushimi Ward, Kyoto',
    lat: 34.9671,
    lng: 135.7727,
    placeId: 'ChIJ_FUSHIMI',
    dayIndex: 0,
    order: 0,
    startTime: '08:30',
    endTime: '10:30',
    category: 'Attraction',
    status: 'Planned',
    notes: 'Walk through Senbon Torii & take photos',
    transportMode: 'Walking',
  },
  {
    id: 'i2',
    title: 'Nishiki Market',
    location: 'Nakagyo Ward, Kyoto',
    lat: 35.005,
    lng: 135.7649,
    placeId: 'ChIJ_NISHIKI',
    dayIndex: 0,
    order: 1,
    startTime: '12:00',
    endTime: '13:30',
    category: 'Food',
    status: 'Booked',
  },
  {
    id: 'i3',
    title: 'Osaka Castle',
    location: 'Chuo Ward, Osaka',
    lat: null,
    lng: null,
    placeId: null,
    dayIndex: 1,
    order: 0,
    category: 'Attraction',
    status: 'Planned',
  },
  {
    id: 'i4',
    title: 'Unscheduled hotel check',
    location: '',
    lat: null,
    lng: null,
    placeId: null,
    dayIndex: 1,
    order: 1,
  },
];

// 1. Cross-platform plan & KML output parity between mobile and web
const mobilePlan = mobileExport.buildTripGoogleMapsExportPlan(trip, sampleItems);
const webPlan = webExport.buildTripGoogleMapsExportPlan(trip, sampleItems);
assert.deepEqual(mobilePlan, webPlan);

const mobileKml = mobileExport.buildTripGoogleMyMapsKml(trip, sampleItems);
const webKml = webExport.buildTripGoogleMyMapsKml(trip, sampleItems);
assert.equal(mobileKml, webKml);

// 2. Verify URL structure & Place ID parameters
assert.equal(mobilePlan.totalItems, 4);
assert.equal(mobilePlan.totalStops, 3);
assert.equal(mobilePlan.skippedWithoutLocation, 1);
assert.equal(mobilePlan.showPerDayRoutes, true);
assert.equal(mobilePlan.days.length, 2);

const fullUrl = new URL(mobilePlan.primaryUrl);
assert.equal(`${fullUrl.origin}${fullUrl.pathname}`, 'https://www.google.com/maps/dir/');
assert.equal(fullUrl.searchParams.get('origin_place_id'), 'ChIJ_FUSHIMI');
assert.equal(fullUrl.searchParams.get('waypoint_place_ids'), 'ChIJ_NISHIKI');
assert.equal(fullUrl.searchParams.get('destination'), 'Chuo Ward, Osaka');
assert.equal(fullUrl.searchParams.get('travelmode'), 'walking');

// 3. Single-stop day route uses search/?api=1
const day2Url = new URL(mobilePlan.days[1].primaryUrl);
assert.equal(`${day2Url.origin}${day2Url.pathname}`, 'https://www.google.com/maps/search/');
assert.equal(day2Url.searchParams.get('query'), 'Chuo Ward, Osaka');

// 4. >10 stop chunking preserves handoff stops and never exceeds 10 stops per leg
const twelveItems = Array.from({ length: 12 }, (_, idx) => ({
  id: `m-${idx}`,
  title: `Stop ${idx + 1}`,
  lat: 35 + idx * 0.01,
  lng: 139 + idx * 0.01,
  dayIndex: 0,
  order: idx,
}));
const twelvePlan = mobileExport.buildTripGoogleMapsExportPlan(trip, twelveItems);
assert.equal(twelvePlan.exceedsSingleRouteLimit, true);
assert.equal(twelvePlan.tripChunks.length, 2);
assert.equal(twelvePlan.tripChunks[0].stops.length, 10);
assert.equal(twelvePlan.tripChunks[1].stops.length, 3);
assert.equal(
  twelvePlan.tripChunks[1].stops[0].id,
  twelvePlan.tripChunks[0].stops[9].id
);

const mixed = withTravelModes(twelveItems.slice(0, 6).map((item, index) => ({
  ...item, transportMode: index === 2 ? 'Public Transport' : null,
})), 'Cycling');
const mixedPlan = mobileExport.buildTripGoogleMapsExportPlan(trip, mixed);
assert.deepEqual(mixedPlan, webExport.buildTripGoogleMapsExportPlan(trip, mixed));
assert.equal(mixedPlan.exceedsSingleRouteLimit, true);
assert.deepEqual(mixedPlan.tripChunks.map(c =>
  [c.startStopNumber, c.endStopNumber, new URL(c.url).searchParams.get('travelmode')]),
  [[1, 3, 'bicycling'], [3, 4, 'transit'], [4, 6, 'bicycling']]);

const transfers = ['Flight', 'Train', 'Bus', 'Ferry', 'Custom', null, null].map((travelKind, i) => ({
  ...twelveItems[i], transportMode: 'Driving', travelKind,
  travelToId: travelKind ? twelveItems[i + 1].id : null, travelMinutes: travelKind ? 30 : null,
}));
const transferPlan = mobileExport.buildTripGoogleMapsExportPlan(trip, transfers);
assert.deepEqual(transferPlan, webExport.buildTripGoogleMapsExportPlan(trip, transfers));
assert.deepEqual(transferPlan.tripChunks.map(c => {
  const url = new URL(c.url);
  return url.searchParams.get('travelmode') ?? url.pathname;
}), ['/maps/search/', '/maps/search/', 'transit', 'transit', '/maps/search/', '/maps/search/', 'driving']);
assert.match(transferPlan.tripChunks[1].label, /Flight · 30 min · Arrival pin/);
assert.match(transferPlan.tripChunks[2].label, /Train · 30 min · Transit/);
assert.match(transferPlan.days[0].chunks[3].label, /Bus · 30 min · Transit/);

// 5. KML XML escaping & KML 2.2 lng,lat,0 coordinate order
assert(mobileKml.includes('<name>Kyoto &amp; Osaka &lt;Autumn&gt;</name>'));
assert(mobileKml.includes('<coordinates>135.7727,34.9671,0</coordinates>'));
assert(mobileKml.includes('<address>Chuo Ward, Osaka</address>'));

// Both whole-trip exports belong in the calendar toolbar menu.
const itineraryPanelSrc = fs.readFileSync(
  path.join(root, 'src/features/itinerary/ItineraryPanel.tsx'),
  'utf8'
);
assert(!itineraryPanelSrc.includes('viewMode'), 'The itinerary should always show the calendar.');
for (const control of ['CalendarDayStrip', 'TravelLeg', 'ReminderPicker', 'TripComments', 'RefreshControl']) {
  assert(itineraryPanelSrc.includes('<' + control), 'Missing calendar control ' + control);
}
const exportMenu = itineraryPanelSrc.match(/<ActionMenu\b[^>]*label="Export"[\s\S]*?<\/ActionMenu>/)?.[0];
assert(exportMenu?.includes('Export to Google Maps'), 'Maps must be available in Export.');
assert(exportMenu.includes('<CalendarExport'), 'The calendar picker must open inside Export.');
assert.equal(itineraryPanelSrc.match(/<CalendarExport\b/g)?.length, 1, 'Avoid a second calendar action outside the menu.');
const workspace = fs.readFileSync('src/features/trips/TripWorkspaceScreen.tsx', 'utf8');
const settings = workspace.match(/<ActionMenu\b[^>]*label="Trip settings"[\s\S]*?<\/ActionMenu>/)?.[0];
for (const action of ['editTrip', 'share', 'invite', '<TripNotificationAction', "setActiveSheet('notifications')"]) {
  assert(settings?.includes(action), `Missing ${action} from Trip settings`);
}
assert.match(workspace, /activeSheet === 'notifications' && \(\s*<ReminderSheet/);
assert(
  !itineraryPanelSrc.includes('Export .ics'),
  'Mobile ItineraryPanel must not expose "Export .ics"'
);

console.log('test-google-maps-export: ok (URLs, >10 chunking, KML 2.2, and web/mobile parity)');
