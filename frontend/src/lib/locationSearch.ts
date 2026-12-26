import { isGoogleMapsUrlInput, parseGoogleMapsUrl } from './placeParser';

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

const USER_AGENT =
  'WanderSync/1.0 (+https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app)';

const searchCache = new Map<string, { time: number; results: LocationResult[] }>();
const reverseCache = new Map<string, { time: number; result: LocationResult | null }>();
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 150;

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
        !dedupedParts.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())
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
  const { timeoutMs = 6000, signal, ...rest } = init;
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

/**
 * Search worldwide OpenStreetMap places via Photon with Nominatim fallback.
 * Safe to call on both server (with User-Agent) and browser (CORS-safe).
 */
export async function searchOpenStreetMapLocations(
  input: string,
  options: { signal?: AbortSignal; isServer?: boolean; limit?: number } = {}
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

  const limit = options.limit ?? 6;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.isServer) {
    headers['User-Agent'] = USER_AGENT;
  }

  let lastError: unknown = null;

  // 1. Primary: Photon search-as-you-type
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=${limit}&lang=en`,
      { headers, signal: options.signal, timeoutMs: 5000 }
    );
    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] };
      if (Array.isArray(json.features)) {
        const parsed = parsePhotonResults(json);
        if (parsed.length > 0) {
          setCacheEntry(searchCache, cacheKey, { results: parsed, time: Date.now() });
          return parsed;
        }
      }
    } else {
      lastError = new Error(`Photon HTTP ${res.status}`);
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
    lastError = err;
  }

  // 2. Fallback: OpenStreetMap Nominatim
  try {
    const nomHeaders: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Language': 'en',
      ...(options.isServer ? { 'User-Agent': USER_AGENT } : {}),
    };
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=${limit}&q=${encodeURIComponent(query)}`,
      { headers: nomHeaders, signal: options.signal, timeoutMs: 5500 }
    );
    if (res.ok) {
      const json = (await res.json()) as NominatimItem[];
      if (Array.isArray(json)) {
        const parsed = parseNominatimResults(json);
        setCacheEntry(searchCache, cacheKey, { results: parsed, time: Date.now() });
        return parsed;
      }
    } else {
      lastError = new Error(`Nominatim HTTP ${res.status}`);
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
    lastError = err;
  }

  if (lastError) {
    throw new Error(
      'Location suggestions are temporarily unavailable. You can still enter a location.'
    );
  }
  return [];
}

/**
 * Reverse-geocode coordinates into a human-readable place name + address.
 */
export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  options: { signal?: AbortSignal; isServer?: boolean } = {}
): Promise<LocationResult | null> {
  if (!isValidLatLng(lat, lng)) return null;
  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    return cached.result;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.isServer) {
    headers['User-Agent'] = USER_AGENT;
  }

  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&lang=en`,
      { headers, signal: options.signal, timeoutMs: 4500 }
    );
    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] };
      const parsed = parsePhotonResults(json)[0] ?? null;
      if (parsed) {
        const withExactCoords: LocationResult | null = { ...parsed, lat, lng };
        setCacheEntry(reverseCache, cacheKey, { result: withExactCoords, time: Date.now() });
        return withExactCoords;
      }
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
  }

  try {
    const nomHeaders: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Language': 'en',
      ...(options.isServer ? { 'User-Agent': USER_AGENT } : {}),
    };
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      { headers: nomHeaders, signal: options.signal, timeoutMs: 4500 }
    );
    if (res.ok) {
      const item = (await res.json()) as NominatimItem;
      const parsed = parseNominatimResults([item])[0] ?? null;
      if (parsed) {
        const withExactCoords: LocationResult | null = { ...parsed, lat, lng };
        setCacheEntry(reverseCache, cacheKey, { result: withExactCoords, time: Date.now() });
        return withExactCoords;
      }
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
  }

  setCacheEntry(reverseCache, cacheKey, {
    result: null,
    time: Date.now(),
  });
  return null;
}

/**
 * Combine a parsed Google Maps URL (already expanded if it was a short link)
 * with reverse/forward geocoding so the caller always gets a human-readable
 * name & address plus hidden coordinates and Google Place ID.
 */
export async function enrichParsedGoogleMapsPlace(
  parsed: ReturnType<typeof parseGoogleMapsUrl>,
  options: { signal?: AbortSignal; isServer?: boolean; fallbackTitle?: string } = {}
): Promise<LocationResult | null> {
  const hintName = parsed.name || options.fallbackTitle;
  const searchQuery = parsed.query || hintName;

  // Case 1: We already have coordinates from the Maps URL
  if (parsed.lat != null && parsed.lng != null) {
    const reversed = await reverseGeocodeCoordinates(parsed.lat, parsed.lng, options).catch(
      () => null
    );
    const finalName = hintName || reversed?.name || 'Pinned Location';
    let finalAddress = reversed?.address || finalName;
    if (
      hintName &&
      reversed?.address &&
      !reversed.address.toLowerCase().includes(hintName.toLowerCase())
    ) {
      // Prepend the explicit Maps place name to the street/city/country tail
      const tailParts = reversed.address.split(',').map((s) => s.trim());
      const withoutPoi =
        reversed.name &&
        tailParts[0]?.toLowerCase() === reversed.name.toLowerCase()
          ? tailParts.slice(1)
          : tailParts;
      finalAddress = [hintName, ...withoutPoi].filter(Boolean).join(', ');
    }

    return {
      id: parsed.googlePlaceId
        ? `gpid:${parsed.googlePlaceId}`
        : `coords:${parsed.lat.toFixed(5)},${parsed.lng.toFixed(5)}`,
      name: finalName,
      address: finalAddress,
      types: reversed?.name.toLowerCase() === finalName.toLowerCase() ? reversed.types : undefined,
      lat: parsed.lat,
      lng: parsed.lng,
      placeId: parsed.googlePlaceId ?? '',
      source: parsed.googlePlaceId ? 'google' : 'osm',
    };
  }

  // Case 2: Query / name without coordinates (e.g. maps/search/?api=1&query=...)
  if (searchQuery) {
    const matches = await searchOpenStreetMapLocations(searchQuery, {
      ...options,
      limit: 3,
    }).catch(() => []);
    const best = matches[0];
    if (best) {
      const finalName = hintName || best.name;
      const finalAddress =
        hintName && !best.address.toLowerCase().includes(hintName.toLowerCase())
          ? `${hintName}, ${best.address}`
          : best.address;
      return {
        id: parsed.googlePlaceId ? `gpid:${parsed.googlePlaceId}` : best.id,
        name: finalName,
        address: finalAddress,
        types: best.types,
        lat: best.lat,
        lng: best.lng,
        placeId: parsed.googlePlaceId ?? best.placeId,
        source: parsed.googlePlaceId ? 'google' : 'osm',
      };
    }

    return {
      id: parsed.googlePlaceId ? `gpid:${parsed.googlePlaceId}` : `query:${searchQuery}`,
      name: hintName || searchQuery,
      address: searchQuery,
      lat: NaN,
      lng: NaN,
      placeId: parsed.googlePlaceId ?? '',
      source: parsed.googlePlaceId ? 'google' : 'osm',
    };
  }

  return null;
}

/** Reset caches in unit tests. */
export function clearLocationSearchCaches(): void {
  searchCache.clear();
  reverseCache.clear();
}
