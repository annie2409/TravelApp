export type ParsedPlace = {
  kind: 'placeId' | 'coords' | 'query' | 'short' | 'unknown';
  googlePlaceId?: string;
  name?: string;
  query?: string;
  shortUrl?: string;
  lat?: number;
  lng?: number;
  raw: string;
};

export type ItineraryPlaceFieldInput = {
  location: string;
  lat?: string | number | null;
  lng?: string | number | null;
  placeId?: string | null;
};

export type ItineraryPlaceFields = {
  location?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
};

const SHORT_MAPS_URL_RE =
  /https?:\/\/(?:maps\.app\.goo\.gl\/[\w-]+|goo\.gl\/maps\/[\w-]+)(?:\?[^\s]*)?/i;

const GOOGLE_MAPS_HOST_RE =
  /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/i;

const STREET_NUMBER_ONLY_RE = /^(?:no\.?\s*|#)?\d+(?:[\s./-]\d+)*[a-z]?$/i;

export type SelectedPlaceSnapshot = {
  name: string;
  location: string;
};

export type ActivityTitleInput = {
  title: string;
  location: string;
  selectedPlace?: SelectedPlaceSnapshot | null;
  resolvedLinkName?: string | null;
};

export const ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE =
  'Enter an activity name or a location.';

function safeDecode(value: string): string {
  const spaced = value.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(spaced).trim();
  } catch {
    return spaced.trim();
  }
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function parseCoordPair(
  value: string
): { lat: number; lng: number; label?: string } | null {
  const trimmed = value.trim();
  const match = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*\(([^)]+)\))?$/
  );
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatLng(lat, lng)) return null;
  const label = match[3]?.trim() || undefined;
  return { lat, lng, label };
}

function looksLikeRawCoordinates(text: string): boolean {
  if (parseCoordPair(text)) return true;
  return /^\d{1,3}°\d{1,2}'[\d.]+"?[NS]\s+\d{1,3}°\d{1,2}'[\d.]+"?[EW]$/i.test(
    text.trim()
  );
}

export function extractUrlAndShareTitle(input: string): {
  url?: string;
  shareTitle?: string;
} {
  const raw = input.trim();
  const urlMatch = raw.match(/https?:\/\/[^\s<>"]+/i);
  if (!urlMatch || urlMatch.index == null) return {};
  const url = urlMatch[0].replace(/[),.;]+$/, '');
  const prefix = raw
    .slice(0, urlMatch.index)
    .replace(/[-–—:|·•\s]+$/, '')
    .trim();
  let shareTitle = prefix;
  const checkOut = shareTitle.match(/^check out\s+(.+?)\s+on google maps$/i);
  if (checkOut) {
    shareTitle = checkOut[1].trim();
  }
  if (!shareTitle || /^https?:\/\//i.test(shareTitle)) {
    return { url };
  }
  return { url, shareTitle };
}

export function isGoogleMapsUrlInput(input: string): boolean {
  const raw = input.trim();
  if (!raw) return false;
  if (SHORT_MAPS_URL_RE.test(raw)) return true;
  const { url } = extractUrlAndShareTitle(raw);
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname.toLowerCase() === 'maps.app.goo.gl' ||
      (parsed.hostname.toLowerCase() === 'goo.gl' &&
        parsed.pathname.toLowerCase().startsWith('/maps/'))
    ) {
      return true;
    }
    if (!GOOGLE_MAPS_HOST_RE.test(parsed.hostname)) return false;
    if (parsed.hostname.toLowerCase().startsWith('maps.')) return true;
    return parsed.pathname.toLowerCase().startsWith('/maps');
  } catch {
    return false;
  }
}

/** Parse a Google Maps URL, share snippet, or bare Place ID into a structured ParsedPlace. */
export function parseGoogleMapsUrl(input: string): ParsedPlace {
  const raw = input.trim();
  if (!raw) return { kind: 'unknown', raw };

  if (/^ChIJ[\w-]+$/.test(raw)) {
    return { kind: 'placeId', googlePlaceId: raw, raw };
  }

  const shortMatch = raw.match(SHORT_MAPS_URL_RE);
  if (shortMatch) {
    const { shareTitle } = extractUrlAndShareTitle(raw);
    return {
      kind: 'short',
      shortUrl: shortMatch[0],
      ...(shareTitle ? { name: shareTitle } : {}),
      raw,
    };
  }

  const { url: extractedUrl, shareTitle } = extractUrlAndShareTitle(raw);
  const target = extractedUrl ?? raw;

  let isGoogleMaps = false;
  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(target);
    if (
      GOOGLE_MAPS_HOST_RE.test(parsedUrl.hostname) &&
      (parsedUrl.hostname.toLowerCase().startsWith('maps.') ||
        parsedUrl.pathname.toLowerCase().startsWith('/maps'))
    ) {
      isGoogleMaps = true;
    }
  } catch {
    parsedUrl = null;
  }

  // A directions link can contain both endpoints. The activity is the destination.
  const params = parsedUrl?.searchParams;
  const explicitId = ['destination_place_id', 'query_place_id', 'place_id']
    .map(key => params?.get(key))
    .find(id => id && /^[\w-]{10,255}$/.test(id));
  let googlePlaceId = explicitId || target.match(/!1s(ChIJ[\w-]+)/)?.[1];

  if (!isGoogleMaps && !googlePlaceId) {
    return { kind: 'unknown', raw };
  }

  let name: string | undefined;
  let query: string | undefined;
  let lat: number | undefined;
  let lng: number | undefined;

  const pinMatches = [
    ...target.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g),
  ];
  if (pinMatches.length > 0) {
    const lastPin = pinMatches[pinMatches.length - 1];
    const pLat = Number(lastPin[1]);
    const pLng = Number(lastPin[2]);
    if (isValidLatLng(pLat, pLng)) {
      lat = pLat;
      lng = pLng;
    }
  }

  const pathname = parsedUrl?.pathname ?? target;
  const placePathMatch = pathname.match(/\/maps\/place\/([^/@?#]+)/i);
  if (placePathMatch) {
    const decoded = safeDecode(placePathMatch[1]);
    const coordPair = parseCoordPair(decoded);
    if (coordPair) {
      lat ??= coordPair.lat;
      lng ??= coordPair.lng;
      if (coordPair.label) name = coordPair.label;
    } else if (decoded && !looksLikeRawCoordinates(decoded)) {
      name = decoded;
    }
  }

  const searchPathMatch = pathname.match(/\/maps\/search\/([^/@?#]+)/i);
  if (searchPathMatch) {
    const decoded = safeDecode(searchPathMatch[1]);
    if (decoded && decoded.toLowerCase() !== 'api=1') {
      const coordPair = parseCoordPair(decoded);
      if (coordPair) {
        lat ??= coordPair.lat;
        lng ??= coordPair.lng;
        if (coordPair.label) name ??= coordPair.label;
      } else if (!looksLikeRawCoordinates(decoded)) {
        query ??= decoded;
        name ??= decoded;
      }
    }
  }

  const dirPathMatch = pathname.match(/\/maps\/dir\/[^/@?#]*\/([^/@?#]+)/i);
  if (dirPathMatch) {
    const decoded = safeDecode(dirPathMatch[1]);
    const coordPair = parseCoordPair(decoded);
    if (coordPair) {
      lat ??= coordPair.lat;
      lng ??= coordPair.lng;
      if (coordPair.label) name ??= coordPair.label;
    } else if (decoded && !looksLikeRawCoordinates(decoded)) {
      query ??= decoded;
      name ??= decoded;
    }
  }

  if (parsedUrl) {
    for (const key of ['q', 'query', 'destination', 'daddr']) {
      const val = parsedUrl.searchParams.get(key);
      if (!val) continue;
      const decoded = val.trim();
      if (!decoded) continue;
      const idQuery = decoded.match(/^place_id:(ChIJ[\w-]+)$/);
      if (idQuery) {
        googlePlaceId ??= idQuery[1];
        continue;
      }
      const coordPair = parseCoordPair(decoded);
      if (coordPair) {
        lat ??= coordPair.lat;
        lng ??= coordPair.lng;
        if (coordPair.label) name ??= coordPair.label;
      } else if (!looksLikeRawCoordinates(decoded)) {
        query ??= decoded;
        name ??= decoded;
      }
    }

    for (const coordKey of ['ll', 'center', 'sll', 'viewpoint']) {
      const val = parsedUrl.searchParams.get(coordKey);
      if (!val) continue;
      const coordPair = parseCoordPair(val);
      if (coordPair) {
        lat ??= coordPair.lat;
        lng ??= coordPair.lng;
      }
    }
  }

  if (lat == null || lng == null) {
    const atMatch = target.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (atMatch) {
      const aLat = Number(atMatch[1]);
      const aLng = Number(atMatch[2]);
      if (isValidLatLng(aLat, aLng)) {
        lat = aLat;
        lng = aLng;
      }
    }
  }

  if (!name && shareTitle) {
    name = shareTitle;
  }

  if (googlePlaceId) {
    return {
      kind: 'placeId',
      googlePlaceId,
      ...(name ? { name } : {}),
      ...(query ? { query } : {}),
      ...(lat != null && lng != null ? { lat, lng } : {}),
      raw,
    };
  }

  if (lat != null && lng != null) {
    return {
      kind: 'coords',
      ...(name ? { name } : {}),
      ...(query ? { query } : {}),
      lat,
      lng,
      raw,
    };
  }

  if (name || query) {
    return {
      kind: 'query',
      ...(name ? { name } : {}),
      ...(query ? { query } : {}),
      raw,
    };
  }

  return { kind: 'unknown', raw };
}

function parseCoordinate(
  value: string | number | null | undefined,
  label: string,
  min: number,
  max: number
): { value?: number; error?: string } {
  if (value == null) return {};
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < min || value > max) {
      return { error: `${label} must be a number between ${min} and ${max}` };
    }
    return { value };
  }
  const trimmed = value.trim();
  if (!trimmed) return {};

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { error: `${label} must be a number between ${min} and ${max}` };
  }
  return { value: parsed };
}

export function buildItineraryPlaceFields(
  input: ItineraryPlaceFieldInput
): { fields: ItineraryPlaceFields; error?: string } {
  const location = input.location.trim();
  const parsed = location ? parseGoogleMapsUrl(location) : null;
  const lat = parseCoordinate(input.lat, 'Latitude', -90, 90);
  const lng = parseCoordinate(input.lng, 'Longitude', -180, 180);
  if (lat.error) return { fields: {}, error: lat.error };
  if (lng.error) return { fields: {}, error: lng.error };

  const latValue = lat.value ?? parsed?.lat;
  const lngValue = lng.value ?? parsed?.lng;
  if ((latValue == null) !== (lngValue == null)) {
    return {
      fields: {},
      error: 'Add both latitude and longitude, or leave both blank',
    };
  }

  const placeId = (input.placeId ?? '').trim() || parsed?.googlePlaceId || '';
  const cleanLocation =
    location && isGoogleMapsUrlInput(location) && parsed?.name
      ? parsed.name
      : location;

  return {
    fields: {
      location: cleanLocation || undefined,
      lat: latValue,
      lng: lngValue,
      placeId: placeId || undefined,
    },
  };
}

/**
 * Extract a concise primary place/location name from a manual location or address string.
 */
export function extractPrimaryLocationName(location: string): string {
  const raw = location.trim();
  if (!raw) return '';

  if (isGoogleMapsUrlInput(raw)) {
    const parsed = parseGoogleMapsUrl(raw);
    if (parsed.name?.trim()) return parsed.name.trim();
    if (parsed.query?.trim()) return extractPrimaryLocationName(parsed.query);
    return 'Pinned Location';
  }

  const normalized = raw.replace(/\s+/g, ' ').trim();
  const coordPair = parseCoordPair(normalized);
  if (coordPair) {
    return coordPair.label || normalized;
  }

  const segments = normalized
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length === 0) return '';
  if (segments.length === 1) return segments[0];

  if (STREET_NUMBER_ONLY_RE.test(segments[0])) {
    return `${segments[0]} ${segments[1]}`;
  }

  return segments[0];
}

/**
 * Determine the activity title, falling back to the structured selected/resolved
 * place name or the concise primary name extracted from the location string.
 */
export function resolveActivityTitle(input: ActivityTitleInput): string {
  const explicitTitle = input.title.trim();
  if (explicitTitle) {
    return explicitTitle;
  }

  const locTrimmed = input.location.trim();
  if (!locTrimmed) {
    return '';
  }

  const linkName = input.resolvedLinkName?.trim();
  if (linkName) {
    return linkName;
  }

  const selectedName = input.selectedPlace?.name?.trim();
  const selectedLoc = input.selectedPlace?.location?.trim();
  if (selectedName && selectedLoc) {
    const normCurrent = locTrimmed.replace(/\s+/g, ' ').toLowerCase();
    const normSelectedLoc = selectedLoc.replace(/\s+/g, ' ').toLowerCase();
    const normSelectedName = selectedName.replace(/\s+/g, ' ').toLowerCase();
    if (normCurrent === normSelectedLoc || normCurrent === normSelectedName) {
      return selectedName;
    }
  }

  return extractPrimaryLocationName(locTrimmed);
}

/** Compute a stable deduplication key for a place. */
export function dedupeKey(input: {
  googlePlaceId?: string | null;
  name: string;
  lat?: number | null;
  lng?: number | null;
}): string {
  if (input.googlePlaceId) {
    return `gpid:${input.googlePlaceId}`;
  }
  const normalizedName = input.name.trim().toLowerCase().replace(/\s+/g, ' ');
  const coords =
    input.lat != null && input.lng != null
      ? `${input.lat.toFixed(3)},${input.lng.toFixed(3)}`
      : 'noll';
  return `n:${normalizedName}|${coords}`;
}
