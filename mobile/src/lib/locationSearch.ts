import {
  extractUrlAndShareTitle,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
} from './placeParser.ts';

export interface LocationResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId: string;
  types?: string[];
  source?: 'google' | 'osm';
}

export interface ResolvedMobilePlace {
  placeId: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  types?: string[];
  source?: 'google' | 'osm';
}

type PhotonFeature = {
  geometry?: { coordinates?: unknown[] };
  properties?: Record<string, unknown>;
};

type NominatimItem = {
  place_id?: number | string;
  type?: string;
  osm_type?: string;
  osm_id?: number | string;
  lat?: string | number;
  lon?: string | number;
  name?: string;
  display_name?: string;
  address?: Record<string, unknown>;
};

const MOBILE_USER_AGENT = 'WanderSyncMobile/1.0';
const ALLOWED_REDIRECT_HOST_RE =
  /^(?:maps\.app\.goo\.gl|goo\.gl|(?:www\.|maps\.)?google\.(?:com|[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2}))$/i;

const searchCache = new Map<string, { time: number; results: LocationResult[] }>();
const reverseCache = new Map<string, { time: number; result: LocationResult | null }>();
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 120;

let webProxyAutocompleteUnavailable = false;
let webProxyResolveUnavailable = false;

export function resetMobileLocationSearchStateForTests(): void {
  searchCache.clear();
  reverseCache.clear();
  webProxyAutocompleteUnavailable = false;
  webProxyResolveUnavailable = false;
}

function readWebOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_WEB_ORIGIN;
  return typeof raw === 'string' ? raw.trim().replace(/\/$/, '') : '';
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function setCacheEntry<V>(map: Map<string, V>, key: string, value: V): void {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

export function parsePhotonResults(data: {
  features?: PhotonFeature[];
}): LocationResult[] {
  const results: LocationResult[] = [];
  const seen = new Set<string>();

  for (const feature of data.features ?? []) {
    if (!feature) continue;
    const props = feature.properties ?? {};
    const coords = feature.geometry?.coordinates ?? [];
    const lng = typeof coords[0] === 'number' ? coords[0] : Number(coords[0]);
    const lat = typeof coords[1] === 'number' ? coords[1] : Number(coords[1]);
    if (!isValidLatLng(lat, lng)) continue;

    const street = [props.housenumber, props.street]
      .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
      .join(' ');
    const primaryName =
      (typeof props.name === 'string' && props.name.trim()) ||
      street ||
      (typeof props.city === 'string' && props.city.trim()) ||
      (typeof props.state === 'string' && props.state.trim()) ||
      (typeof props.country === 'string' && props.country.trim()) ||
      '';
    if (!primaryName) continue;

    const rawParts = [
      primaryName,
      street,
      props.district,
      props.city,
      props.state,
      props.country,
    ].filter((v): v is string => typeof v === 'string' && Boolean(v.trim()));

    const dedupedParts: string[] = [];
    for (const part of rawParts) {
      const trimmed = part.trim();
      if (
        !dedupedParts.some(
          (existing) => existing.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        dedupedParts.push(trimmed);
      }
    }

    const address = dedupedParts.join(', ');
    const id = `osm:${props.osm_type ?? 'P'}:${props.osm_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}:${primaryName}`}`;
    const labelKey = `${address.toLowerCase()}|${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (seen.has(id) || seen.has(labelKey)) continue;
    seen.add(id);
    seen.add(labelKey);

    results.push({
      id,
      name: primaryName,
      address,
      lat,
      lng,
      placeId: '',
      types: typeof props.osm_value === 'string' ? [props.osm_value] : undefined,
      source: 'osm',
    });
  }

  return results;
}

export function parseNominatimResults(items: NominatimItem[]): LocationResult[] {
  const results: LocationResult[] = [];
  const seen = new Set<string>();

  for (const item of items ?? []) {
    if (!item) continue;
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!isValidLatLng(lat, lng)) continue;

    const displayName =
      typeof item.display_name === 'string' ? item.display_name.trim() : '';
    const rawName = typeof item.name === 'string' ? item.name.trim() : '';
    const firstPart = displayName.split(',')[0]?.trim() ?? '';
    const name = rawName || firstPart;
    if (!name) continue;

    const addrObj = item.address ?? {};
    const compactParts = [
      name,
      [addrObj.house_number, addrObj.road]
        .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
        .join(' '),
      addrObj.suburb ?? addrObj.neighbourhood ?? addrObj.city_district,
      addrObj.city ?? addrObj.town ?? addrObj.village ?? addrObj.municipality,
      addrObj.state,
      addrObj.country,
    ].filter((v): v is string => typeof v === 'string' && Boolean(v.trim()));

    const deduped: string[] = [];
    for (const p of compactParts) {
      const trimmed = p.trim();
      if (!deduped.some((e) => e.toLowerCase() === trimmed.toLowerCase())) {
        deduped.push(trimmed);
      }
    }

    const address = deduped.length >= 2 ? deduped.join(', ') : displayName || name;
    const id = `nom:${item.osm_type ?? 'N'}:${item.osm_id ?? item.place_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`;
    if (seen.has(id)) continue;
    seen.add(id);

    results.push({
      id,
      name,
      address,
      lat,
      lng,
      placeId: '',
      types: item.type ? [item.type] : undefined,
      source: 'osm',
    });
  }

  return results;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit & { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<Response> {
  const { timeoutMs = 5500, signal, ...rest } = init;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...rest, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function searchLocations(
  input: string,
  signal?: AbortSignal
): Promise<LocationResult[]> {
  const query = input.trim().slice(0, 200);
  if (query.length < 2 || /^https?:\/\//i.test(query) || isGoogleMapsUrlInput(query)) {
    return [];
  }

  const cacheKey = query.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    return cached.results;
  }

  // 1. Prefer the WanderSync web proxy (/api/places/autocomplete) when reachable
  const origin = readWebOrigin();
  if (origin && !webProxyAutocompleteUnavailable) {
    try {
      const res = await fetchWithTimeout(
        `${origin}/api/places/autocomplete?q=${encodeURIComponent(query)}`,
        {
          headers: { Accept: 'application/json' },
          signal,
          timeoutMs: 3500,
        }
      );
      if (res.status === 404) {
        webProxyAutocompleteUnavailable = true;
      } else if (res.ok) {
        const json = (await res.json()) as { results?: LocationResult[] };
        if (Array.isArray(json.results)) {
          setCacheEntry(searchCache, cacheKey, { results: json.results, time: Date.now() });
          return json.results;
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  let lastError: unknown = null;

  // 2. Direct Photon worldwide OpenStreetMap autocomplete
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': MOBILE_USER_AGENT,
        },
        signal,
        timeoutMs: 5500,
      }
    );
    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] };
      if (Array.isArray(json.features)) {
        const results = parsePhotonResults(json);
        if (results.length > 0) {
          setCacheEntry(searchCache, cacheKey, { results, time: Date.now() });
          return results;
        }
      }
    } else {
      lastError = new Error(`Photon HTTP ${res.status}`);
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    lastError = err;
  }

  // 3. Direct Nominatim fallback
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(query)}`,
      {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'en',
          'User-Agent': MOBILE_USER_AGENT,
        },
        signal,
        timeoutMs: 5500,
      }
    );
    if (res.ok) {
      const json = (await res.json()) as NominatimItem[];
      if (Array.isArray(json)) {
        const results = parseNominatimResults(json);
        setCacheEntry(searchCache, cacheKey, { results, time: Date.now() });
        return results;
      }
    } else {
      lastError = new Error(`Nominatim HTTP ${res.status}`);
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    lastError = err;
  }

  if (lastError) {
    throw new Error(
      'Location suggestions are temporarily unavailable. You can still enter a location.'
    );
  }
  return [];
}

async function reverseGeocodeMobile(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<LocationResult | null> {
  if (!isValidLatLng(lat, lng)) return null;
  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    return cached.result;
  }

  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&lang=en`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': MOBILE_USER_AGENT,
        },
        signal,
        timeoutMs: 4500,
      }
    );
    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] };
      const first = parsePhotonResults(json)[0] ?? null;
      if (first) {
        const result: LocationResult | null = { ...first, lat, lng };
        setCacheEntry(reverseCache, cacheKey, { result, time: Date.now() });
        return result;
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'en',
          'User-Agent': MOBILE_USER_AGENT,
        },
        signal,
        timeoutMs: 4500,
      }
    );
    if (res.ok) {
      const item = (await res.json()) as NominatimItem;
      const first = parseNominatimResults([item])[0] ?? null;
      if (first) {
        const result: LocationResult | null = { ...first, lat, lng };
        setCacheEntry(reverseCache, cacheKey, { result, time: Date.now() });
        return result;
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  setCacheEntry(reverseCache, cacheKey, {
    result: null,
    time: Date.now(),
  });
  return null;
}

function isAllowedGoogleMapsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    if (!ALLOWED_REDIRECT_HOST_RE.test(host)) return false;
    if (host === 'goo.gl' && !u.pathname.toLowerCase().startsWith('/maps/')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function expandShortUrlDirect(
  shortUrl: string,
  signal?: AbortSignal
): Promise<{ finalUrl: string; ogTitle?: string }> {
  if (!isAllowedGoogleMapsUrl(shortUrl)) {
    throw new Error('Unsupported Google Maps short URL.');
  }

  const res = await fetchWithTimeout(shortUrl, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      Accept: 'text/html,application/xhtml+xml,*/*',
      'Accept-Language': 'en',
      'User-Agent': MOBILE_USER_AGENT,
    },
    signal,
    timeoutMs: 6000,
  });

  let finalUrl = res.url || shortUrl;
  if (!isAllowedGoogleMapsUrl(finalUrl)) {
    throw new Error('Unsupported redirect target for Google Maps short URL.');
  }
  let ogTitle: string | undefined;

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    const html = (await res.text()).slice(0, 65_536);
    const canonicalMatch =
      html.match(
        /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i
      ) ??
      html.match(
        /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i
      ) ??
      html.match(
        /<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i
      );
    if (canonicalMatch?.[1]) {
      const candidate = decodeHtmlEntities(canonicalMatch[1]);
      if (isAllowedGoogleMapsUrl(candidate)) {
        finalUrl = candidate;
      }
    }

    const titleMatch =
      html.match(
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
      ) ??
      html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i
      );
    if (titleMatch?.[1]) {
      const cleaned = decodeHtmlEntities(titleMatch[1])
        .replace(/\s*[-·•]\s*Google Maps\s*$/i, '')
        .trim();
      if (cleaned && !/^google maps$/i.test(cleaned)) {
        ogTitle = cleaned;
      }
    }
  }

  return { finalUrl, ogTitle };
}

/**
 * Resolve a pasted Google Maps link (full, @lat,lng/query, or shortened
 * maps.app.goo.gl / goo.gl/maps) OR a plain-text location string on save.
 */
export async function resolveMobilePlaceInput(
  input: string,
  signal?: AbortSignal
): Promise<ResolvedMobilePlace | null> {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Try WanderSync web proxy (/api/places/resolve) when reachable
  const origin = readWebOrigin();
  if (origin && !webProxyResolveUnavailable) {
    try {
      const res = await fetchWithTimeout(`${origin}/api/places/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ input: trimmed }),
        signal,
        timeoutMs: 5000,
      });
      if (res.status === 404) {
        webProxyResolveUnavailable = true;
      } else if (res.ok) {
        const json = (await res.json()) as {
          place?: {
            name: string;
            address: string;
            lat?: number;
            lng?: number;
            placeId?: string;
            types?: string[];
            source?: 'google' | 'osm';
          } | null;
        };
        if (json.place) {
          return {
            placeId: json.place.placeId ?? '',
            name: json.place.name,
            address: json.place.address,
            lat: typeof json.place.lat === 'number' ? json.place.lat : undefined,
            lng: typeof json.place.lng === 'number' ? json.place.lng : undefined,
            ...(json.place.types && { types: json.place.types }),
            source: json.place.source,
          };
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  // 2. Direct mobile resolution (React Native fetch follows short-link redirects natively)
  if (isGoogleMapsUrlInput(trimmed) || /^ChIJ[\w-]+$/.test(trimmed)) {
    const { shareTitle } = extractUrlAndShareTitle(trimmed);
    let parsed = parseGoogleMapsUrl(trimmed);
    let ogTitle: string | undefined;

    if (parsed.kind === 'short' && parsed.shortUrl) {
      const expanded = await expandShortUrlDirect(parsed.shortUrl, signal).catch(
        () => null
      );
      if (!expanded) return null;
      ogTitle = expanded.ogTitle;
      parsed = parseGoogleMapsUrl(expanded.finalUrl);
    }

    const hintName = parsed.name || shareTitle || ogTitle;
    const searchQuery = parsed.query || hintName;

    if (parsed.lat != null && parsed.lng != null) {
      const reversed = await reverseGeocodeMobile(
        parsed.lat,
        parsed.lng,
        signal
      ).catch(() => null);
      const finalName = hintName || reversed?.name || 'Pinned Location';
      let finalAddress = reversed?.address || finalName;
      if (
        hintName &&
        reversed?.address &&
        !reversed.address.toLowerCase().includes(hintName.toLowerCase())
      ) {
        const tailParts = reversed.address.split(',').map((s) => s.trim());
        const withoutPoi =
          reversed.name &&
          tailParts[0]?.toLowerCase() === reversed.name.toLowerCase()
            ? tailParts.slice(1)
            : tailParts;
        finalAddress = [hintName, ...withoutPoi].filter(Boolean).join(', ');
      }
      return {
        placeId: parsed.googlePlaceId ?? '',
        name: finalName,
        address: finalAddress,
        types: reversed?.name.toLowerCase() === finalName.toLowerCase() ? reversed.types : undefined,
        lat: parsed.lat,
        lng: parsed.lng,
        source: parsed.googlePlaceId ? 'google' : 'osm',
      };
    }

    if (searchQuery) {
      const matches = await searchLocations(searchQuery, signal).catch(() => []);
      const best = matches[0];
      if (best) {
        const finalName = hintName || best.name;
        const finalAddress =
          hintName && !best.address.toLowerCase().includes(hintName.toLowerCase())
            ? `${hintName}, ${best.address}`
            : best.address;
        return {
          placeId: parsed.googlePlaceId || best.placeId,
          name: finalName,
          address: finalAddress,
          ...(best.types && { types: best.types }),
          lat: best.lat,
          lng: best.lng,
          source: parsed.googlePlaceId ? 'google' : 'osm',
        };
      }
      return {
        placeId: parsed.googlePlaceId ?? '',
        name: hintName || searchQuery,
        address: searchQuery,
        source: parsed.googlePlaceId ? 'google' : 'osm',
      };
    }

    return null;
  }

  // 3. Plain-text address / place lookup on save
  if (trimmed.length >= 2) {
    const matches = await searchLocations(trimmed, signal).catch(() => []);
    const first = matches[0];
    if (first) {
      return {
        placeId: first.placeId,
        name: first.name,
        address: first.address,
        lat: first.lat,
        lng: first.lng,
        ...(first.types && { types: first.types }),
        source: first.source,
      };
    }
  }

  return null;
}
