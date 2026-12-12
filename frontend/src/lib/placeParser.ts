// src/lib/placeParser.ts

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

const SHORT_MAPS_URL_RE =
  /https?:\/\/(?:maps\.app\.goo\.gl\/[\w-]+|goo\.gl\/maps\/[\w-]+)(?:\?[^\s]*)?/i;

const GOOGLE_MAPS_HOST_RE =
  /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/i;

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

function parseCoordPair(value: string): { lat: number; lng: number; label?: string } | null {
  const trimmed = value.trim();
  // Match "-33.8567844, 151.2152967" or "48.8584,2.2945 (Eiffel Tower)"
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
  // DMS style like 48°51'30.2"N 2°17'40.2"E
  return /^\d{1,3}°\d{1,2}'[\d.]+"?[NS]\s+\d{1,3}°\d{1,2}'[\d.]+"?[EW]$/i.test(
    text.trim()
  );
}

/**
 * Extract an embedded URL and any leading share-sheet title text
 * (e.g. "Sydney Opera House\nhttps://maps.app.goo.gl/xyz").
 */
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
  // Strip generic share prefixes like "Check out X on Google Maps"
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

/**
 * Returns true if the input is a Google Maps URL or share-sheet snippet
 * containing a Google Maps URL (full, search/query, @lat,lng, or shortened).
 */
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

/**
 * Parse a Google Maps URL, share-sheet snippet, or bare Place ID string
 * into a structured ParsedPlace without dropping companion fields.
 */
export function parseGoogleMapsUrl(input: string): ParsedPlace {
  const raw = input.trim();
  if (!raw) return { kind: 'unknown', raw };

  // 1. Bare Place ID: starts with ChIJ
  if (/^ChIJ[\w-]+$/.test(raw)) {
    return { kind: 'placeId', googlePlaceId: raw, raw };
  }

  // 2. Short link (maps.app.goo.gl or goo.gl/maps) — requires HTTP redirect expansion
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

  // Extract Place ID from query params or !1sChIJ... protobuf segment
  let googlePlaceId: string | undefined;
  const placeIdParam = target.match(
    /[?&](?:place_id|query_place_id|destination_place_id|origin_place_id)=(ChIJ[\w-]+)/
  );
  if (placeIdParam) {
    googlePlaceId = placeIdParam[1];
  } else {
    const dataPattern = target.match(/!1s(ChIJ[\w-]+)/);
    if (dataPattern) {
      googlePlaceId = dataPattern[1];
    }
  }

  if (!isGoogleMaps && !googlePlaceId) {
    return { kind: 'unknown', raw };
  }

  let name: string | undefined;
  let query: string | undefined;
  let lat: number | undefined;
  let lng: number | undefined;

  // Prefer exact pin coordinates (!3d<lat>!4d<lng>) over viewport camera (@<lat>,<lng>)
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

  // Path extraction: /maps/place/<name>/, /maps/search/<query>/, /maps/dir/.../<dest>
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

  // Query parameters: q, query, destination, ll, center, sll
  if (parsedUrl) {
    for (const key of ['q', 'query', 'destination', 'daddr']) {
      const val = parsedUrl.searchParams.get(key);
      if (!val) continue;
      const decoded = val.trim();
      if (!decoded) continue;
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

  // Viewport @<lat>,<lng> fallback when !3d!4d / query coords are absent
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

/**
 * Compute a stable deduplication key for a place.
 */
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
