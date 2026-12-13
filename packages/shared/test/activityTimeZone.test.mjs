import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyActivityDateTimeChange,
  applyActivityLocationChange,
  applyManualTimeZoneOverride,
  buildGoogleCalendarEventUrl,
  buildGoogleCalendarExport,
  createActivityTimeZoneDraft,
  filterIanaTimeZones,
  formatTimeZoneBadge,
  lookupCoordinateTimeZone,
  lookupLocationTimeZone,
  resetTimeZoneOverrideToAuto,
  resolveActivityTimeZone,
} from '../src/index.ts';

test('resolves offline coordinates and location text to canonical IANA timezones', () => {
  assert.equal(lookupCoordinateTimeZone(35.6762, 139.6503), 'Asia/Tokyo');
  assert.equal(lookupCoordinateTimeZone(51.5074, -0.1278), 'Europe/London');
  assert.equal(lookupCoordinateTimeZone(-33.8688, 151.2093), 'Australia/Sydney');
  assert.equal(lookupCoordinateTimeZone(40.7128, -74.006), 'America/New_York');

  assert.equal(
    lookupLocationTimeZone({
      location: 'Senso-ji Temple, Asakusa, Tokyo, Japan',
    }),
    'Asia/Tokyo'
  );
  assert.equal(
    lookupLocationTimeZone({
      location:
        'https://www.google.com/maps/place/Senso-ji/@35.7147651,139.7966553,17z',
    }),
    'Asia/Tokyo'
  );
});

test('(a) selecting time first uses system/browser timezone, then selecting Tokyo location updates timezone to Asia/Tokyo preserving local wall-clock time', () => {
  const systemTz = 'Australia/Sydney';

  let draft = createActivityTimeZoneDraft({}, systemTz);
  assert.equal(draft.timeZone, 'Australia/Sydney');
  assert.equal(draft.timeZoneManual, false);

  draft = applyActivityDateTimeChange(draft, {
    date: '2026-04-01',
    startTime: '09:00',
    endTime: '11:00',
  });
  assert.equal(draft.date, '2026-04-01');
  assert.equal(draft.startTime, '09:00');
  assert.equal(draft.endTime, '11:00');
  assert.equal(draft.timeZone, 'Australia/Sydney');

  draft = applyActivityLocationChange(
    draft,
    {
      location: 'Senso-ji Temple, 2-3-1 Asakusa, Taito City, Tokyo, Japan',
      lat: 35.7148,
      lng: 139.7967,
    },
    systemTz
  );

  assert.equal(draft.timeZone, 'Asia/Tokyo');
  assert.equal(draft.timeZoneManual, false);
  assert.equal(draft.date, '2026-04-01');
  assert.equal(draft.startTime, '09:00');
  assert.equal(draft.endTime, '11:00');

  // Changing to London updates to Europe/London while keeping 09:00-11:00
  draft = applyActivityLocationChange(
    draft,
    {
      location: 'Borough Market, London, UK',
      lat: 51.5055,
      lng: -0.091,
    },
    systemTz
  );
  assert.equal(draft.timeZone, 'Europe/London');
  assert.equal(draft.startTime, '09:00');
  assert.equal(draft.endTime, '11:00');

  // Clearing location falls back to current system/browser timezone
  draft = applyActivityLocationChange(
    draft,
    { location: '', lat: null, lng: null },
    systemTz
  );
  assert.equal(draft.timeZone, 'Australia/Sydney');
  assert.equal(draft.startTime, '09:00');
});

test('(b) manual timezone override is preserved even if location changes, and can be reset back to auto location timezone', () => {
  const systemTz = 'Australia/Sydney';
  let draft = createActivityTimeZoneDraft(
    {
      date: '2026-04-01',
      startTime: '09:00',
      endTime: '10:30',
    },
    systemTz
  );

  draft = applyManualTimeZoneOverride(draft, 'America/New_York');
  assert.equal(draft.timeZone, 'America/New_York');
  assert.equal(draft.timeZoneManual, true);

  // Picking Tokyo does NOT overwrite manual override
  draft = applyActivityLocationChange(
    draft,
    {
      location: 'Shibuya Sky, Tokyo, Japan',
      lat: 35.6585,
      lng: 139.7022,
    },
    systemTz
  );
  assert.equal(draft.timeZone, 'America/New_York');
  assert.equal(draft.timeZoneManual, true);
  assert.equal(draft.startTime, '09:00');
  assert.equal(draft.endTime, '10:30');

  // Resetting manual override snaps cleanly back to Tokyo location timezone
  draft = resetTimeZoneOverrideToAuto(draft, systemTz);
  assert.equal(draft.timeZoneManual, false);
  assert.equal(draft.timeZone, 'Asia/Tokyo');
});

test('(c) Google Calendar export uses location ctz when location set, device/browser ctz without location, and manual override ctz when overridden', () => {
  // 1. With Tokyo location (laptop/phone in America/Los_Angeles) -> ctz=Asia/Tokyo & exact 09:00-11:00 wall-clock
  const withLocation = buildGoogleCalendarExport(
    {
      title: 'Senso-ji Morning Visit',
      location: '2-3-1 Asakusa, Tokyo, Japan',
      lat: 35.7148,
      lng: 139.7967,
      date: '2026-04-01',
      startTime: '09:00',
      endTime: '11:00',
      notes: 'Meet at Kaminarimon Gate',
      category: 'Attraction',
    },
    {
      tripName: 'Japan Spring 2026',
      systemTimeZone: 'America/Los_Angeles',
    }
  );
  assert.equal(withLocation.ctz, 'Asia/Tokyo');
  assert.equal(withLocation.dates, '20260401T090000/20260401T110000');
  const parsedLocUrl = new URL(withLocation.url);
  assert.equal(parsedLocUrl.origin + parsedLocUrl.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(parsedLocUrl.searchParams.get('action'), 'TEMPLATE');
  assert.equal(parsedLocUrl.searchParams.get('ctz'), 'Asia/Tokyo');
  assert.equal(parsedLocUrl.searchParams.get('dates'), '20260401T090000/20260401T110000');
  assert.equal(parsedLocUrl.searchParams.get('text'), 'Senso-ji Morning Visit');
  assert.equal(parsedLocUrl.searchParams.get('location'), '2-3-1 Asakusa, Tokyo, Japan');

  // 2. Without location -> uses current browser/device IANA timezone
  const withoutLocation = buildGoogleCalendarExport(
    {
      title: 'Pack suitcases & check passports',
      dayIndex: 1,
      startTime: '18:30',
    },
    {
      tripStartDate: '2026-04-01',
      systemTimeZone: 'Australia/Sydney',
    }
  );
  assert.equal(withoutLocation.ctz, 'Australia/Sydney');
  assert.equal(withoutLocation.dates, '20260402T183000/20260402T193000');
  assert.equal(
    new URL(withoutLocation.url).searchParams.get('ctz'),
    'Australia/Sydney'
  );

  // 3. With manual timezone override -> uses overridden ctz even when Tokyo coordinates exist
  const withOverrideUrl = buildGoogleCalendarEventUrl(
    {
      title: 'Remote Call with London Office',
      location: 'Shinjuku Hotel, Tokyo',
      lat: 35.6938,
      lng: 139.7034,
      date: '2026-04-03',
      startTime: '23:00',
      endTime: '00:30',
      timeZone: 'Europe/London',
      timeZoneManual: true,
    },
    {
      systemTimeZone: 'Australia/Sydney',
    }
  );
  const parsedOverride = new URL(withOverrideUrl);
  assert.equal(parsedOverride.searchParams.get('ctz'), 'Europe/London');
  // Overnight end time rolls cleanly to next calendar day without host-TZ shift
  assert.equal(
    parsedOverride.searchParams.get('dates'),
    '20260403T230000/20260404T003000'
  );

  // 4. All-day activity without startTime -> YYYYMMDD/YYYYMMDD + ctz
  const allDay = buildGoogleCalendarExport(
    {
      title: 'Kyoto Free Exploration',
      location: 'Kyoto, Japan',
      dayIndex: 2,
    },
    {
      tripStartDate: '2026-04-01',
      systemTimeZone: 'Australia/Sydney',
    }
  );
  assert.equal(allDay.allDay, true);
  assert.equal(allDay.ctz, 'Asia/Tokyo');
  assert.equal(allDay.dates, '20260403/20260404');
});

test('formats timezone badges and filters IANA search queries cleanly', () => {
  assert.equal(formatTimeZoneBadge('Asia/Tokyo', '2026-04-01'), 'Asia/Tokyo (GMT+9)');
  assert.equal(
    formatTimeZoneBadge('Asia/Kolkata', '2026-04-01'),
    'Asia/Kolkata (GMT+5:30)'
  );
  const tokyoMatches = filterIanaTimeZones('tokyo');
  assert(tokyoMatches.includes('Asia/Tokyo'));
  const resolved = resolveActivityTimeZone({
    systemTimeZone: 'Europe/Paris',
  });
  assert.equal(resolved.source, 'device');
  assert.equal(resolved.timeZone, 'Europe/Paris');
});
