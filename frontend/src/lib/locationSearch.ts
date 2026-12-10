export interface LocationResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId: string;
}

type Feature = {
  geometry?: { coordinates?: unknown[] };
  properties?: Record<string, unknown>;
};

const cache = new Map<string, { time: number; results: LocationResult[] }>();

export function parseLocationResults(data: {
  features?: Feature[];
}): LocationResult[] {
  const results: LocationResult[] = [];
  const seen = new Set<string>();
  for (const feature of data.features ?? []) {
    if (!feature) continue;
    const properties = feature.properties ?? {};
    const [lng, lat] = feature.geometry?.coordinates ?? [];
    const name = typeof properties.name === 'string' ? properties.name : '';
    if (
      !name ||
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      continue;
    const street = [properties.housenumber, properties.street]
      .filter((v) => typeof v === 'string')
      .join(' ');
    const parts = [
      name,
      street,
      properties.district,
      properties.city,
      properties.state,
      properties.country,
    ].filter(
      (value): value is string => typeof value === 'string' && Boolean(value),
    );
    const address = [...new Set(parts)].join(', ');
    const id = `${properties.osm_type ?? ''}:${properties.osm_id ?? `${lat},${lng}:${name}`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    results.push({ id, name, address, lat, lng, placeId: '' });
  }
  return results;
}

/** Photon supports search-as-you-type on worldwide OpenStreetMap data. */
export async function searchLocations(
  input: string,
  signal?: AbortSignal,
): Promise<LocationResult[]> {
  const query = input.trim().slice(0, 200);
  if (query.length < 2 || /^https?:\/\//i.test(query)) return [];
  const cached = cache.get(query.toLowerCase());
  if (cached && Date.now() - cached.time < 300_000) return cached.results;
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timeout = setTimeout(abort, 8000);
  let data: { features?: Feature[] };
  try {
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`,
      { signal: controller.signal },
    );
    if (!response.ok)
      throw new Error(
        'Location suggestions are temporarily unavailable. You can still enter a location.',
      );
    data = (await response.json()) as { features?: Feature[] };
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
  if (!Array.isArray(data.features))
    throw new Error('Location suggestions are temporarily unavailable.');
  const results = parseLocationResults(data);
  if (cache.size >= 50) cache.delete(cache.keys().next().value!);
  cache.set(query.toLowerCase(), { time: Date.now(), results });
  return results;
}
