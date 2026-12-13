import tzLookupImport from '@photostructure/tz-lookup';

const tzLookupFn: (lat: number, lng: number) => string =
  typeof tzLookupImport === 'function'
    ? tzLookupImport
    : (
        tzLookupImport as unknown as {
          default: (lat: number, lng: number) => string;
        }
      ).default;

export type TimeZoneSource = 'manual' | 'location' | 'device';

export interface ActivityLocationTimeZoneInput {
  lat?: number | null;
  lng?: number | null;
  location?: string | null;
}

export interface ActivityTimeZoneStateInput
  extends ActivityLocationTimeZoneInput {
  timeZone?: string | null;
  timeZoneManual?: boolean | null;
  systemTimeZone?: string | null;
}

export interface ResolvedActivityTimeZone {
  timeZone: string;
  source: TimeZoneSource;
  isManual: boolean;
  locationTimeZone: string | null;
  deviceTimeZone: string;
}

export interface ActivityFormDraft {
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  lat: number | null | undefined;
  lng: number | null | undefined;
  timeZone: string;
  timeZoneManual: boolean;
}

const CURATED_IANA_TIMEZONES: readonly string[] = [
  'UTC',
  'Pacific/Midway',
  'Pacific/Honolulu',
  'Pacific/Tahiti',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Vancouver',
  'America/Tijuana',
  'America/Phoenix',
  'America/Denver',
  'America/Edmonton',
  'America/Chicago',
  'America/Winnipeg',
  'America/Mexico_City',
  'America/Cancun',
  'America/Guatemala',
  'America/New_York',
  'America/Toronto',
  'America/Bogota',
  'America/Lima',
  'America/Panama',
  'America/Halifax',
  'America/Santiago',
  'America/Caracas',
  'America/Puerto_Rico',
  'America/St_Johns',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'America/Montevideo',
  'Atlantic/Azores',
  'Atlantic/Cape_Verde',
  'Atlantic/Reykjavik',
  'Europe/London',
  'Europe/Dublin',
  'Europe/Lisbon',
  'Africa/Casablanca',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Madrid',
  'Europe/Amsterdam',
  'Europe/Brussels',
  'Europe/Zurich',
  'Europe/Vienna',
  'Europe/Prague',
  'Europe/Budapest',
  'Europe/Warsaw',
  'Europe/Stockholm',
  'Europe/Oslo',
  'Europe/Copenhagen',
  'Africa/Lagos',
  'Europe/Athens',
  'Europe/Helsinki',
  'Europe/Bucharest',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Asia/Jerusalem',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Africa/Nairobi',
  'Asia/Riyadh',
  'Asia/Qatar',
  'Asia/Tehran',
  'Asia/Dubai',
  'Asia/Baku',
  'Indian/Mauritius',
  'Asia/Kabul',
  'Asia/Karachi',
  'Asia/Tashkent',
  'Asia/Kolkata',
  'Asia/Colombo',
  'Asia/Kathmandu',
  'Asia/Dhaka',
  'Asia/Almaty',
  'Asia/Yangon',
  'Asia/Bangkok',
  'Asia/Ho_Chi_Minh',
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Manila',
  'Asia/Hong_Kong',
  'Asia/Macau',
  'Asia/Taipei',
  'Asia/Shanghai',
  'Asia/Makassar',
  'Australia/Perth',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Darwin',
  'Australia/Adelaide',
  'Australia/Brisbane',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Australia/Hobart',
  'Pacific/Guam',
  'Pacific/Port_Moresby',
  'Pacific/Noumea',
  'Pacific/Fiji',
  'Pacific/Auckland',
  'Pacific/Tongatapu',
];

const PLACE_TEXT_FALLBACKS: ReadonlyArray<readonly [string, string]> = [
  ['new south wales', 'Australia/Sydney'],
  ['united arab emirates', 'Asia/Dubai'],
  ['united kingdom', 'Europe/London'],
  ['czech republic', 'Europe/Prague'],
  ['south africa', 'Africa/Johannesburg'],
  ['south korea', 'Asia/Seoul'],
  ['new zealand', 'Pacific/Auckland'],
  ['ho chi minh', 'Asia/Ho_Chi_Minh'],
  ['kuala lumpur', 'Asia/Kuala_Lumpur'],
  ['buenos aires', 'America/Argentina/Buenos_Aires'],
  ['rio de janeiro', 'America/Sao_Paulo'],
  ['mexico city', 'America/Mexico_City'],
  ['san francisco', 'America/Los_Angeles'],
  ['los angeles', 'America/Los_Angeles'],
  ['las vegas', 'America/Los_Angeles'],
  ['san diego', 'America/Los_Angeles'],
  ['salt lake city', 'America/Denver'],
  ['new orleans', 'America/Chicago'],
  ['washington dc', 'America/New_York'],
  ['new york', 'America/New_York'],
  ['hong kong', 'Asia/Hong_Kong'],
  ['chiang mai', 'Asia/Bangkok'],
  ['gold coast', 'Australia/Brisbane'],
  ['abu dhabi', 'Asia/Dubai'],
  ['tel aviv', 'Asia/Jerusalem'],
  ['sao paulo', 'America/Sao_Paulo'],
  ['cape town', 'Africa/Johannesburg'],
  ['da nang', 'Asia/Ho_Chi_Minh'],
  ['bora bora', 'Pacific/Tahiti'],
  ['new delhi', 'Asia/Kolkata'],
  ['tokyo', 'Asia/Tokyo'],
  ['shibuya', 'Asia/Tokyo'],
  ['shinjuku', 'Asia/Tokyo'],
  ['asakusa', 'Asia/Tokyo'],
  ['ginza', 'Asia/Tokyo'],
  ['harajuku', 'Asia/Tokyo'],
  ['roppongi', 'Asia/Tokyo'],
  ['akihabara', 'Asia/Tokyo'],
  ['tsukiji', 'Asia/Tokyo'],
  ['kyoto', 'Asia/Tokyo'],
  ['osaka', 'Asia/Tokyo'],
  ['nara', 'Asia/Tokyo'],
  ['sapporo', 'Asia/Tokyo'],
  ['hokkaido', 'Asia/Tokyo'],
  ['fukuoka', 'Asia/Tokyo'],
  ['okinawa', 'Asia/Tokyo'],
  ['yokohama', 'Asia/Tokyo'],
  ['hiroshima', 'Asia/Tokyo'],
  ['hakone', 'Asia/Tokyo'],
  ['kamakura', 'Asia/Tokyo'],
  ['japan', 'Asia/Tokyo'],
  ['seoul', 'Asia/Seoul'],
  ['busan', 'Asia/Seoul'],
  ['jeju', 'Asia/Seoul'],
  ['incheon', 'Asia/Seoul'],
  ['korea', 'Asia/Seoul'],
  ['taipei', 'Asia/Taipei'],
  ['kaohsiung', 'Asia/Taipei'],
  ['taiwan', 'Asia/Taipei'],
  ['kowloon', 'Asia/Hong_Kong'],
  ['macau', 'Asia/Macau'],
  ['macao', 'Asia/Macau'],
  ['shanghai', 'Asia/Shanghai'],
  ['beijing', 'Asia/Shanghai'],
  ['chengdu', 'Asia/Shanghai'],
  ['shenzhen', 'Asia/Shanghai'],
  ['guangzhou', 'Asia/Shanghai'],
  ['china', 'Asia/Shanghai'],
  ['singapore', 'Asia/Singapore'],
  ['bangkok', 'Asia/Bangkok'],
  ['phuket', 'Asia/Bangkok'],
  ['thailand', 'Asia/Bangkok'],
  ['saigon', 'Asia/Ho_Chi_Minh'],
  ['hanoi', 'Asia/Ho_Chi_Minh'],
  ['vietnam', 'Asia/Ho_Chi_Minh'],
  ['bali', 'Asia/Makassar'],
  ['ubud', 'Asia/Makassar'],
  ['denpasar', 'Asia/Makassar'],
  ['seminyak', 'Asia/Makassar'],
  ['canggu', 'Asia/Makassar'],
  ['jakarta', 'Asia/Jakarta'],
  ['penang', 'Asia/Kuala_Lumpur'],
  ['malaysia', 'Asia/Kuala_Lumpur'],
  ['manila', 'Asia/Manila'],
  ['cebu', 'Asia/Manila'],
  ['philippines', 'Asia/Manila'],
  ['mumbai', 'Asia/Kolkata'],
  ['delhi', 'Asia/Kolkata'],
  ['bengaluru', 'Asia/Kolkata'],
  ['bangalore', 'Asia/Kolkata'],
  ['jaipur', 'Asia/Kolkata'],
  ['india', 'Asia/Kolkata'],
  ['dubai', 'Asia/Dubai'],
  ['doha', 'Asia/Qatar'],
  ['qatar', 'Asia/Qatar'],
  ['istanbul', 'Europe/Istanbul'],
  ['turkey', 'Europe/Istanbul'],
  ['turkiye', 'Europe/Istanbul'],
  ['jerusalem', 'Asia/Jerusalem'],
  ['sydney', 'Australia/Sydney'],
  ['bondi', 'Australia/Sydney'],
  ['canberra', 'Australia/Sydney'],
  ['melbourne', 'Australia/Melbourne'],
  ['brisbane', 'Australia/Brisbane'],
  ['cairns', 'Australia/Brisbane'],
  ['queensland', 'Australia/Brisbane'],
  ['adelaide', 'Australia/Adelaide'],
  ['perth', 'Australia/Perth'],
  ['hobart', 'Australia/Hobart'],
  ['tasmania', 'Australia/Hobart'],
  ['darwin', 'Australia/Darwin'],
  ['auckland', 'Pacific/Auckland'],
  ['queenstown', 'Pacific/Auckland'],
  ['wellington', 'Pacific/Auckland'],
  ['christchurch', 'Pacific/Auckland'],
  ['fiji', 'Pacific/Fiji'],
  ['tahiti', 'Pacific/Tahiti'],
  ['honolulu', 'Pacific/Honolulu'],
  ['waikiki', 'Pacific/Honolulu'],
  ['oahu', 'Pacific/Honolulu'],
  ['maui', 'Pacific/Honolulu'],
  ['hawaii', 'Pacific/Honolulu'],
  ['london', 'Europe/London'],
  ['edinburgh', 'Europe/London'],
  ['manchester', 'Europe/London'],
  ['glasgow', 'Europe/London'],
  ['oxford', 'Europe/London'],
  ['cambridge', 'Europe/London'],
  ['england', 'Europe/London'],
  ['scotland', 'Europe/London'],
  ['dublin', 'Europe/Dublin'],
  ['ireland', 'Europe/Dublin'],
  ['lisbon', 'Europe/Lisbon'],
  ['porto', 'Europe/Lisbon'],
  ['portugal', 'Europe/Lisbon'],
  ['paris', 'Europe/Paris'],
  ['nice', 'Europe/Paris'],
  ['lyon', 'Europe/Paris'],
  ['france', 'Europe/Paris'],
  ['berlin', 'Europe/Berlin'],
  ['munich', 'Europe/Berlin'],
  ['frankfurt', 'Europe/Berlin'],
  ['hamburg', 'Europe/Berlin'],
  ['germany', 'Europe/Berlin'],
  ['rome', 'Europe/Rome'],
  ['milan', 'Europe/Rome'],
  ['florence', 'Europe/Rome'],
  ['venice', 'Europe/Rome'],
  ['naples', 'Europe/Rome'],
  ['amalfi', 'Europe/Rome'],
  ['italy', 'Europe/Rome'],
  ['madrid', 'Europe/Madrid'],
  ['barcelona', 'Europe/Madrid'],
  ['seville', 'Europe/Madrid'],
  ['valencia', 'Europe/Madrid'],
  ['spain', 'Europe/Madrid'],
  ['amsterdam', 'Europe/Amsterdam'],
  ['netherlands', 'Europe/Amsterdam'],
  ['brussels', 'Europe/Brussels'],
  ['bruges', 'Europe/Brussels'],
  ['belgium', 'Europe/Brussels'],
  ['zurich', 'Europe/Zurich'],
  ['geneva', 'Europe/Zurich'],
  ['interlaken', 'Europe/Zurich'],
  ['zermatt', 'Europe/Zurich'],
  ['switzerland', 'Europe/Zurich'],
  ['vienna', 'Europe/Vienna'],
  ['salzburg', 'Europe/Vienna'],
  ['austria', 'Europe/Vienna'],
  ['prague', 'Europe/Prague'],
  ['czechia', 'Europe/Prague'],
  ['budapest', 'Europe/Budapest'],
  ['hungary', 'Europe/Budapest'],
  ['warsaw', 'Europe/Warsaw'],
  ['krakow', 'Europe/Warsaw'],
  ['poland', 'Europe/Warsaw'],
  ['stockholm', 'Europe/Stockholm'],
  ['sweden', 'Europe/Stockholm'],
  ['oslo', 'Europe/Oslo'],
  ['norway', 'Europe/Oslo'],
  ['copenhagen', 'Europe/Copenhagen'],
  ['denmark', 'Europe/Copenhagen'],
  ['athens', 'Europe/Athens'],
  ['santorini', 'Europe/Athens'],
  ['mykonos', 'Europe/Athens'],
  ['greece', 'Europe/Athens'],
  ['reykjavik', 'Atlantic/Reykjavik'],
  ['iceland', 'Atlantic/Reykjavik'],
  ['manhattan', 'America/New_York'],
  ['brooklyn', 'America/New_York'],
  ['boston', 'America/New_York'],
  ['miami', 'America/New_York'],
  ['orlando', 'America/New_York'],
  ['atlanta', 'America/New_York'],
  ['philadelphia', 'America/New_York'],
  ['chicago', 'America/Chicago'],
  ['austin', 'America/Chicago'],
  ['dallas', 'America/Chicago'],
  ['houston', 'America/Chicago'],
  ['nashville', 'America/Chicago'],
  ['denver', 'America/Denver'],
  ['banff', 'America/Denver'],
  ['calgary', 'America/Denver'],
  ['phoenix', 'America/Phoenix'],
  ['sedona', 'America/Phoenix'],
  ['seattle', 'America/Los_Angeles'],
  ['portland', 'America/Los_Angeles'],
  ['anchorage', 'America/Anchorage'],
  ['alaska', 'America/Anchorage'],
  ['toronto', 'America/Toronto'],
  ['montreal', 'America/Toronto'],
  ['ottawa', 'America/Toronto'],
  ['vancouver', 'America/Vancouver'],
  ['whistler', 'America/Vancouver'],
  ['cdmx', 'America/Mexico_City'],
  ['cancun', 'America/Cancun'],
  ['tulum', 'America/Cancun'],
  ['brazil', 'America/Sao_Paulo'],
  ['argentina', 'America/Argentina/Buenos_Aires'],
  ['lima', 'America/Lima'],
  ['cusco', 'America/Lima'],
  ['peru', 'America/Lima'],
  ['bogota', 'America/Bogota'],
  ['medellin', 'America/Bogota'],
  ['colombia', 'America/Bogota'],
  ['santiago', 'America/Santiago'],
  ['chile', 'America/Santiago'],
  ['cairo', 'Africa/Cairo'],
  ['egypt', 'Africa/Cairo'],
  ['marrakech', 'Africa/Casablanca'],
  ['casablanca', 'Africa/Casablanca'],
  ['morocco', 'Africa/Casablanca'],
  ['johannesburg', 'Africa/Johannesburg'],
  ['nairobi', 'Africa/Nairobi'],
  ['kenya', 'Africa/Nairobi'],
];

const validationCache = new Map<string, boolean>();

export function isValidIanaTimeZone(tz?: string | null): boolean {
  if (typeof tz !== 'string') return false;
  const trimmed = tz.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (
    !trimmed.includes('/') &&
    trimmed !== 'UTC' &&
    trimmed !== 'GMT'
  ) {
    return false;
  }
  const cached = validationCache.get(trimmed);
  if (cached !== undefined) return cached;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    validationCache.set(trimmed, true);
    return true;
  } catch {
    validationCache.set(trimmed, false);
    return false;
  }
}

export function normalizeIanaTimeZone(tz?: string | null): string | null {
  if (typeof tz !== 'string') return null;
  const trimmed = tz.trim();
  if (!trimmed) return null;
  if (trimmed === 'Etc/UTC' || trimmed === 'Etc/GMT' || trimmed === 'GMT') {
    return 'UTC';
  }
  return isValidIanaTimeZone(trimmed) ? trimmed : null;
}

export function getSystemTimeZone(overrideSystemTz?: string | null): string {
  const overridden = normalizeIanaTimeZone(overrideSystemTz);
  if (overridden) return overridden;
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const normalized = normalizeIanaTimeZone(resolved);
    if (normalized) return normalized;
  } catch {
    // Ignore Intl lookup errors on constrained runtimes
  }
  return 'UTC';
}

export function lookupCoordinateTimeZone(
  lat?: number | null,
  lng?: number | null
): string | null {
  if (
    lat == null ||
    lng == null ||
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  try {
    const found = tzLookupFn(lat, lng);
    return normalizeIanaTimeZone(found);
  } catch {
    return null;
  }
}

export function extractCoordsFromLocationText(
  location?: string | null
): { lat: number; lng: number } | null {
  if (!location || typeof location !== 'string') return null;
  const raw = location.trim();
  if (!raw) return null;

  const pinMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(raw);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  const atMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(raw);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  const queryMatch = /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i.exec(
    raw
  );
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  const pairMatch = /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\b/.exec(raw);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  return null;
}

function normalizeForTokenMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function lookupPlaceTextTimeZone(
  location?: string | null
): string | null {
  if (!location || typeof location !== 'string') return null;
  const directIana = normalizeIanaTimeZone(location);
  if (directIana) return directIana;

  let decoded = location;
  try {
    decoded = decodeURIComponent(location.replace(/\+/g, ' '));
  } catch {
    decoded = location;
  }

  const normalized = ` ${normalizeForTokenMatch(decoded)} `;
  if (normalized.trim().length < 2) return null;

  for (const [needle, tz] of PLACE_TEXT_FALLBACKS) {
    if (normalized.includes(` ${needle} `)) {
      return tz;
    }
  }
  return null;
}

export function lookupLocationTimeZone(
  input?: ActivityLocationTimeZoneInput | null
): string | null {
  if (!input) return null;

  const fromCoords = lookupCoordinateTimeZone(input.lat, input.lng);
  if (fromCoords) return fromCoords;

  const extracted = extractCoordsFromLocationText(input.location);
  if (extracted) {
    const fromExtracted = lookupCoordinateTimeZone(extracted.lat, extracted.lng);
    if (fromExtracted) return fromExtracted;
  }

  return lookupPlaceTextTimeZone(input.location);
}

export function resolveActivityTimeZone(
  input: ActivityTimeZoneStateInput = {}
): ResolvedActivityTimeZone {
  const deviceTimeZone = getSystemTimeZone(input.systemTimeZone);
  const locationTimeZone = lookupLocationTimeZone({
    lat: input.lat,
    lng: input.lng,
    location: input.location,
  });

  if (input.timeZoneManual) {
    const manual = normalizeIanaTimeZone(input.timeZone);
    if (manual) {
      return {
        timeZone: manual,
        source: 'manual',
        isManual: true,
        locationTimeZone,
        deviceTimeZone,
      };
    }
  }

  if (locationTimeZone) {
    return {
      timeZone: locationTimeZone,
      source: 'location',
      isManual: false,
      locationTimeZone,
      deviceTimeZone,
    };
  }

  const hasLocationInput =
    Boolean(input.location?.trim()) ||
    (input.lat != null && input.lng != null);
  if (hasLocationInput) {
    const persisted = normalizeIanaTimeZone(input.timeZone);
    if (persisted) {
      return {
        timeZone: persisted,
        source: 'location',
        isManual: false,
        locationTimeZone: persisted,
        deviceTimeZone,
      };
    }
  }

  return {
    timeZone: deviceTimeZone,
    source: 'device',
    isManual: false,
    locationTimeZone: null,
    deviceTimeZone,
  };
}

export function createActivityTimeZoneDraft(
  initial: Partial<ActivityFormDraft> = {},
  systemTimeZone?: string | null
): ActivityFormDraft {
  const resolved = resolveActivityTimeZone({
    lat: initial.lat ?? null,
    lng: initial.lng ?? null,
    location: initial.location ?? '',
    timeZone: initial.timeZone ?? null,
    timeZoneManual: initial.timeZoneManual ?? false,
    systemTimeZone,
  });
  return {
    date: initial.date ?? '',
    startTime: initial.startTime ?? '',
    endTime: initial.endTime ?? '',
    location: initial.location ?? '',
    lat: initial.lat,
    lng: initial.lng,
    timeZone: resolved.timeZone,
    timeZoneManual: resolved.isManual,
  };
}

export function applyActivityDateTimeChange(
  draft: ActivityFormDraft,
  patch: Partial<Pick<ActivityFormDraft, 'date' | 'startTime' | 'endTime'>>
): ActivityFormDraft {
  return {
    ...draft,
    ...(patch.date !== undefined ? { date: patch.date } : {}),
    ...(patch.startTime !== undefined ? { startTime: patch.startTime } : {}),
    ...(patch.endTime !== undefined ? { endTime: patch.endTime } : {}),
  };
}

export function applyActivityLocationChange(
  draft: ActivityFormDraft,
  nextLocation: {
    location: string;
    lat?: number | null;
    lng?: number | null;
  },
  systemTimeZone?: string | null
): ActivityFormDraft {
  if (draft.timeZoneManual) {
    return {
      ...draft,
      location: nextLocation.location,
      lat: nextLocation.lat,
      lng: nextLocation.lng,
    };
  }

  const resolved = resolveActivityTimeZone({
    location: nextLocation.location,
    lat: nextLocation.lat ?? null,
    lng: nextLocation.lng ?? null,
    timeZoneManual: false,
    systemTimeZone,
  });

  return {
    ...draft,
    location: nextLocation.location,
    lat: nextLocation.lat,
    lng: nextLocation.lng,
    timeZone: resolved.timeZone,
    timeZoneManual: false,
  };
}

export function applyManualTimeZoneOverride(
  draft: ActivityFormDraft,
  nextTimeZone: string
): ActivityFormDraft {
  const normalized = normalizeIanaTimeZone(nextTimeZone);
  if (!normalized) return draft;
  return {
    ...draft,
    timeZone: normalized,
    timeZoneManual: true,
  };
}

export function resetTimeZoneOverrideToAuto(
  draft: ActivityFormDraft,
  systemTimeZone?: string | null
): ActivityFormDraft {
  const resolved = resolveActivityTimeZone({
    location: draft.location,
    lat: draft.lat ?? null,
    lng: draft.lng ?? null,
    timeZoneManual: false,
    systemTimeZone,
  });
  return {
    ...draft,
    timeZone: resolved.timeZone,
    timeZoneManual: false,
  };
}

let cachedSupportedTimeZones: string[] | null = null;

export function getSupportedIanaTimeZones(): string[] {
  if (cachedSupportedTimeZones) return cachedSupportedTimeZones;
  const set = new Set<string>();
  for (const tz of CURATED_IANA_TIMEZONES) {
    if (isValidIanaTimeZone(tz)) set.add(tz);
  }
  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      for (const tz of intlWithSupported.supportedValuesOf('timeZone')) {
        if (isValidIanaTimeZone(tz)) set.add(tz);
      }
    }
  } catch {
    // Ignore on older runtimes and rely on curated worldwide list
  }
  cachedSupportedTimeZones = Array.from(set).sort((a, b) => {
    if (a === 'UTC') return -1;
    if (b === 'UTC') return 1;
    return a.localeCompare(b);
  });
  return cachedSupportedTimeZones;
}

export function getTimeZoneShortOffset(
  timeZone: string,
  referenceDateStr?: string | null
): string {
  const normalized = normalizeIanaTimeZone(timeZone);
  if (!normalized) return '';
  if (normalized === 'UTC') return 'UTC';
  try {
    let refDate = new Date();
    if (referenceDateStr && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateStr)) {
      const [y, m, d] = referenceDateStr.split('-').map(Number);
      refDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    } else {
      refDate = new Date(
        Date.UTC(
          refDate.getUTCFullYear(),
          refDate.getUTCMonth(),
          refDate.getUTCDate(),
          12,
          0,
          0
        )
      );
    }

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: normalized,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(refDate);

    const num = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? NaN);
    const zYear = num('year');
    const zMonth = num('month');
    const zDay = num('day');
    const zHour = num('hour');
    const zMinute = num('minute');
    const zSecond = num('second');

    if (
      [zYear, zMonth, zDay, zHour, zMinute, zSecond].every((n) =>
        Number.isFinite(n)
      )
    ) {
      const zonedAsUtc = Date.UTC(
        zYear,
        zMonth - 1,
        zDay,
        zHour === 24 ? 0 : zHour,
        zMinute,
        zSecond
      );
      const diffMinutes = Math.round(
        (zonedAsUtc - refDate.getTime()) / 60_000
      );
      if (diffMinutes === 0) return 'UTC';
      const sign = diffMinutes > 0 ? '+' : '-';
      const abs = Math.abs(diffMinutes);
      const hrs = Math.floor(abs / 60);
      const mins = abs % 60;
      return mins === 0
        ? `GMT${sign}${hrs}`
        : `GMT${sign}${hrs}:${String(mins).padStart(2, '0')}`;
    }
  } catch {
    // Ignore formatting fallback errors
  }
  return '';
}

export function formatTimeZoneBadge(
  timeZone: string,
  referenceDateStr?: string | null
): string {
  const normalized = normalizeIanaTimeZone(timeZone) || 'UTC';
  const offset = getTimeZoneShortOffset(normalized, referenceDateStr);
  if (!offset || offset === normalized) return normalized;
  return `${normalized} (${offset})`;
}

export function filterIanaTimeZones(
  query: string,
  currentTimeZone?: string | null,
  limit = 60
): string[] {
  const all = getSupportedIanaTimeZones();
  const q = query.trim().toLowerCase().replace(/\s+/g, '_');
  const qPlain = query.trim().toLowerCase();

  if (!qPlain) {
    const current = normalizeIanaTimeZone(currentTimeZone);
    const prioritized = CURATED_IANA_TIMEZONES.filter((tz) =>
      isValidIanaTimeZone(tz)
    );
    const out: string[] = [];
    if (current) out.push(current);
    for (const tz of prioritized) {
      if (!out.includes(tz)) out.push(tz);
      if (out.length >= limit) break;
    }
    return out;
  }

  const startsWithCity: string[] = [];
  const includesMatch: string[] = [];

  for (const tz of all) {
    const lower = tz.toLowerCase();
    const human = lower.replace(/_/g, ' ');
    const city = lower.split('/').pop() ?? lower;
    if (
      city.startsWith(q) ||
      city.replace(/_/g, ' ').startsWith(qPlain) ||
      lower.startsWith(q)
    ) {
      startsWithCity.push(tz);
    } else if (lower.includes(q) || human.includes(qPlain)) {
      includesMatch.push(tz);
    }
  }

  return [...startsWithCity, ...includesMatch].slice(0, limit);
}

export function getTimeZoneSourceLabel(source: TimeZoneSource): string {
  if (source === 'manual') return 'Manual override';
  if (source === 'location') return 'Location auto';
  return 'Device default';
}
