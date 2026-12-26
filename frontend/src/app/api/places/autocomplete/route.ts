import { NextRequest, NextResponse } from 'next/server';
import {
  searchOpenStreetMapLocations,
  type LocationResult,
} from '@/lib/locationSearch';

export const runtime = 'nodejs';

const ipBuckets = new Map<string, { windowStart: number; count: number }>();
const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 90;

function allowRequest(req: NextRequest): boolean {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const bucket = ipBuckets.get(ip);
  if (!bucket || now - bucket.windowStart > WINDOW_MS) {
    if (ipBuckets.size > 500) {
      const first = ipBuckets.keys().next().value;
      if (first !== undefined) ipBuckets.delete(first);
    }
    ipBuckets.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= MAX_REQ_PER_WINDOW;
}

async function searchGooglePlacesServer(
  query: string,
  serverApiKey: string
): Promise<LocationResult[] | null> {
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': serverApiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.types',
      },
      body: JSON.stringify({ textQuery: query, maxResultCount: 6 }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      places?: Array<{
        id?: string;
        types?: string[];
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
    };
    const out: LocationResult[] = [];
    for (const p of json.places ?? []) {
      const lat = p.location?.latitude;
      const lng = p.location?.longitude;
      if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        continue;
      }
      const name = p.displayName?.text?.trim() || p.formattedAddress?.trim() || '';
      if (!name) continue;
      const address = p.formattedAddress?.trim() || name;
      out.push({
        id: p.id ? `gpid:${p.id}` : `google:${lat},${lng}`,
        name,
        address,
        lat,
        lng,
        placeId: p.id ?? '',
        types: p.types,
        source: 'google',
      });
    }
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!allowRequest(req)) {
    return NextResponse.json(
      { error: 'Too many location requests. Please pause briefly.' },
      { status: 429 }
    );
  }

  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (q.length < 2 || q.length > 200 || /^https?:\/\//i.test(q)) {
    return NextResponse.json({ results: [], source: 'osm' });
  }

  const serverGoogleKey =
    process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim() ||
    process.env.GOOGLE_PLACES_SERVER_API_KEY?.trim() ||
    '';

  if (serverGoogleKey) {
    const googleResults = await searchGooglePlacesServer(q, serverGoogleKey);
    if (googleResults) {
      return NextResponse.json({ results: googleResults, source: 'google' });
    }
  }

  try {
    const results = await searchOpenStreetMapLocations(q, {
      isServer: true,
      limit: 6,
    });
    return NextResponse.json({ results, source: 'osm' });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Location suggestions are temporarily unavailable.';
    return NextResponse.json({ error: message, results: [] }, { status: 502 });
  }
}
