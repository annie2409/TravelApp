/**
 * Unit and contract tests for mobile native DateTimePicker fields,
 * wall-clock preservation, location-aware IANA timezones, manual overrides,
 * Google Calendar export URLs, and cross-package parity.
 */
import assert from 'node:assert/strict';
import { stayDuration } from '../src/lib/stayDuration.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const mobileRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.join(mobileRoot, '..');

assert.equal(
  fs.readFileSync(path.join(mobileRoot, 'src/lib/stayDuration.ts'), 'utf8'),
  fs.readFileSync(path.join(repoRoot, 'frontend/src/lib/stayDuration.ts'), 'utf8'),
  'Stay duration must behave consistently on mobile and web'
);
assert.equal(stayDuration('23:45', '', '15').endTime, '00:00');
assert.equal(stayDuration('23:45', '', '25').endTime, '00:10');
assert.match(stayDuration('23:45', '00:10', null).hint, /next day/);
assert.equal(stayDuration('23:45', '00:10', null).value, '25');
assert.equal(stayDuration('09:15', '10:10', null).value, '55');
assert.equal(stayDuration('09:15', '10:10', '').endTime, '');
assert.equal(stayDuration('', '', '60').endTime, '');
assert.equal(stayDuration('09:15', '', '1439').endTime, '09:14');
for (const value of ['-1', '0', '1e2', '1.5', '1440']) {
  assert(stayDuration('09:15', '', value).error);
}

const mobileTzPath = path.join(mobileRoot, 'src/lib/activityTimeZone.ts');
const webTzPath = path.join(repoRoot, 'frontend/src/lib/activityTimeZone.ts');
const sharedTzPath = path.join(repoRoot, 'packages/shared/src/activityTimeZone.ts');

const mobileGcalPath = path.join(mobileRoot, 'src/lib/googleCalendar.ts');
const webGcalPath = path.join(repoRoot, 'frontend/src/lib/googleCalendar.ts');
const sharedGcalPath = path.join(repoRoot, 'packages/shared/src/googleCalendar.ts');

// 1. Verify 1:1 source parity across packages/shared, frontend, and mobile
assert.equal(
  fs.readFileSync(mobileTzPath, 'utf8'),
  fs.readFileSync(sharedTzPath, 'utf8'),
  'mobile activityTimeZone.ts must stay 1:1 with packages/shared'
);
assert.equal(
  fs.readFileSync(webTzPath, 'utf8'),
  fs.readFileSync(sharedTzPath, 'utf8'),
  'frontend activityTimeZone.ts must stay 1:1 with packages/shared'
);
assert.equal(
  fs.readFileSync(mobileGcalPath, 'utf8'),
  fs.readFileSync(sharedGcalPath, 'utf8'),
  'mobile googleCalendar.ts must stay 1:1 with packages/shared'
);
assert.equal(
  fs.readFileSync(webGcalPath, 'utf8'),
  fs.readFileSync(sharedGcalPath, 'utf8'),
  'frontend googleCalendar.ts must stay 1:1 with packages/shared'
);

const {
  applyActivityDateTimeChange,
  applyActivityLocationChange,
  applyManualTimeZoneOverride,
  createActivityTimeZoneDraft,
  resetTimeZoneOverrideToAuto,
  resolveActivityTimeZone,
} = await import(pathToFileURL(mobileTzPath).href);

const {
  buildGoogleCalendarEventUrl,
  buildGoogleCalendarExport,
} = await import(pathToFileURL(mobileGcalPath).href);

const {
  addDaysToYmd,
  formatTripDayHeading,
  formatDisplayDate,
  formatDisplayTime,
  formatPickerDateToHm,
  formatPickerDateToYmd,
  parseHmToLocalPickerDate,
  parseYmdToLocalPickerDate,
} = await import(
  pathToFileURL(path.join(mobileRoot, 'src/lib/datetime/wallClock.ts')).href
);

const { prepareMobileActivitySubmission } = await import(
  pathToFileURL(path.join(mobileRoot, 'src/features/itinerary/activityForm.ts'))
    .href
);

// 2. Wall-clock roundtrip preservation for native DateTimePicker values
const pickerDate = parseYmdToLocalPickerDate('2026-04-01');
assert.equal(formatPickerDateToYmd(pickerDate), '2026-04-01');
assert.equal(formatDisplayDate('2026-04-01'), 'Wed, Apr 1, 2026');
assert.equal(addDaysToYmd('2026-04-01', 2), '2026-04-03');
assert.equal(formatTripDayHeading('2027-09-30T00:00:00Z', 0), 'Day 1: 30 Sep 2027');
assert.equal(formatTripDayHeading('2027-09-30', 1), 'Day 2: 1 Oct 2027');
assert.equal(formatTripDayHeading('2027-12-31', 2), 'Day 3: 2 Jan 2028');
assert.equal(formatTripDayHeading('2028-02-28', 1), 'Day 2: 29 Feb 2028');
assert.equal(formatTripDayHeading(null, 1), 'Day 2');
assert.equal(formatTripDayHeading('2027-02-29', 0), 'Day 1');

const pickerTime = parseHmToLocalPickerDate('09:00');
assert.equal(formatPickerDateToHm(pickerTime), '09:00');
assert.equal(formatDisplayTime('09:00'), '9:00 AM');
assert.equal(formatDisplayTime('14:45'), '2:45 PM');

// 3a. Selecting time first -> system/browser timezone -> selecting Tokyo updates to Asia/Tokyo preserving wall-clock time
let draft = createActivityTimeZoneDraft({}, 'Australia/Sydney');
assert.equal(draft.timeZone, 'Australia/Sydney');
assert.equal(draft.timeZoneManual, false);

draft = applyActivityDateTimeChange(draft, {
  date: '2026-04-01',
  startTime: '09:00',
  endTime: '11:00',
});
assert.equal(draft.timeZone, 'Australia/Sydney');
assert.equal(draft.startTime, '09:00');
assert.equal(draft.endTime, '11:00');

draft = applyActivityLocationChange(
  draft,
  {
    location: 'Meiji Jingu, Shibuya, Tokyo, Japan',
    lat: 35.6764,
    lng: 139.6993,
  },
  'Australia/Sydney'
);
assert.equal(draft.timeZone, 'Asia/Tokyo');
assert.equal(draft.timeZoneManual, false);
assert.equal(draft.date, '2026-04-01');
assert.equal(draft.startTime, '09:00');
assert.equal(draft.endTime, '11:00');

// Also verify prepareMobileActivitySubmission auto-resolves Tokyo timezone when coordinates resolve on submit
const autoSubmit = await prepareMobileActivitySubmission(
  {
    editing: false,
    title: 'Morning Shrine Walk',
    location: 'Meiji Jingu',
    lat: null,
    lng: null,
    placeId: '',
    date: '2026-04-01',
    startTime: '09:00',
    endTime: '11:00',
    timeZone: 'Australia/Sydney',
    timeZoneManual: false,
    systemTimeZone: 'Australia/Sydney',
    notes: '',
    category: 'Attraction',
    status: 'Planned',
    budget: 0,
  },
  async () => ({
    placeId: 'ChIJmeiji',
    name: 'Meiji Jingu',
    address: '1-1 Yoyogikamizonocho, Shibuya, Tokyo, Japan',
    lat: 35.6764,
    lng: 139.6993,
  })
);
assert.equal(autoSubmit.error, undefined);
assert.equal(autoSubmit.payload?.timeZone, 'Asia/Tokyo');
assert.equal(autoSubmit.payload?.timeZoneManual, false);
assert.equal(autoSubmit.payload?.startTime, '09:00');
assert.equal(autoSubmit.payload?.endTime, '11:00');

// 3b. Manual timezone override preserved when location changes
let manualDraft = applyManualTimeZoneOverride(draft, 'America/New_York');
assert.equal(manualDraft.timeZone, 'America/New_York');
assert.equal(manualDraft.timeZoneManual, true);

manualDraft = applyActivityLocationChange(
  manualDraft,
  {
    location: 'Tower Bridge, London, UK',
    lat: 51.5055,
    lng: -0.0754,
  },
  'Australia/Sydney'
);
assert.equal(manualDraft.timeZone, 'America/New_York');
assert.equal(manualDraft.timeZoneManual, true);

const manualSubmit = await prepareMobileActivitySubmission(
  {
    editing: true,
    title: 'Cross-TZ Sync Call',
    location: 'Tower Bridge, London, UK',
    lat: 51.5055,
    lng: -0.0754,
    placeId: 'ChIJtower',
    date: '2026-04-01',
    startTime: '09:00',
    endTime: '10:00',
    timeZone: 'America/New_York',
    timeZoneManual: true,
    systemTimeZone: 'Australia/Sydney',
    notes: '',
    category: 'Other',
    status: 'Planned',
    budget: 0,
  },
  async () => null
);
assert.equal(manualSubmit.payload?.timeZone, 'America/New_York');
assert.equal(manualSubmit.payload?.timeZoneManual, true);

const resetDraft = resetTimeZoneOverrideToAuto(manualDraft, 'Australia/Sydney');
assert.equal(resetDraft.timeZoneManual, false);
assert.equal(resetDraft.timeZone, 'Europe/London');

// 3c. Google Calendar export URLs: location ctz, device fallback ctz, and manual override ctz
const gcalWithLoc = buildGoogleCalendarExport(
  {
    title: 'TeamLab Planets',
    location: 'Toyosu, Koto City, Tokyo',
    lat: 35.6491,
    lng: 139.7898,
    date: '2026-04-02',
    startTime: '09:00',
    endTime: '11:00',
  },
  { systemTimeZone: 'Australia/Sydney' }
);
assert.equal(gcalWithLoc.ctz, 'Asia/Tokyo');
assert.equal(gcalWithLoc.dates, '20260402T090000/20260402T110000');
assert.equal(
  new URL(gcalWithLoc.url).searchParams.get('ctz'),
  'Asia/Tokyo'
);

const gcalNoLocUrl = buildGoogleCalendarEventUrl(
  {
    title: 'Airport Check-in Reminder',
    date: '2026-04-01',
    startTime: '06:30',
    endTime: '07:30',
  },
  { systemTimeZone: 'Australia/Sydney' }
);
assert.equal(new URL(gcalNoLocUrl).searchParams.get('ctz'), 'Australia/Sydney');
assert.equal(
  new URL(gcalNoLocUrl).searchParams.get('dates'),
  '20260401T063000/20260401T073000'
);

const gcalOverrideUrl = buildGoogleCalendarEventUrl(
  {
    title: 'Client Call while in Tokyo',
    location: 'Shinjuku, Tokyo',
    lat: 35.6938,
    lng: 139.7034,
    date: '2026-04-02',
    startTime: '15:00',
    endTime: '16:00',
    timeZone: 'Europe/Paris',
    timeZoneManual: true,
  },
  { systemTimeZone: 'Australia/Sydney' }
);
assert.equal(new URL(gcalOverrideUrl).searchParams.get('ctz'), 'Europe/Paris');

// 4. Native DateTimePicker & config contract checks across mobile
const pkg = JSON.parse(
  fs.readFileSync(path.join(mobileRoot, 'package.json'), 'utf8')
);
assert(
  pkg.dependencies?.['@react-native-community/datetimepicker'],
  '@react-native-community/datetimepicker must be installed in mobile/package.json'
);
assert(
  pkg.dependencies?.['@photostructure/tz-lookup'],
  '@photostructure/tz-lookup must be installed in mobile/package.json'
);

const appJson = JSON.parse(
  fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8')
);
const hasPickerPlugin = (appJson.expo?.plugins ?? []).some((p) =>
  Array.isArray(p)
    ? p[0] === '@react-native-community/datetimepicker'
    : p === '@react-native-community/datetimepicker'
);
assert(
  hasPickerPlugin,
  'mobile/app.json must configure @react-native-community/datetimepicker plugin'
);

for (const rel of [
  'src/features/itinerary/ItemFormModal.tsx',
  'src/features/trips/CreateTripModal.tsx',
  'src/features/places/PlaceDetailScreen.tsx',
]) {
  const src = fs.readFileSync(path.join(mobileRoot, rel), 'utf8');
  assert(
    src.includes('DateTimeField'),
    `${rel} must use native DateTimeField instead of plain text date/time inputs`
  );
  assert(
    !/YYYY-MM-DD|HH:mm/.test(src),
    `${rel} must not expose raw YYYY-MM-DD or HH:mm text input labels`
  );
}

assert.equal(
  resolveActivityTimeZone({ systemTimeZone: 'Australia/Sydney' }).source,
  'device'
);

console.log(
  'test-datetime-timezone: ok (native pickers, location TZ, manual override, Google Calendar export & parity verified)'
);
