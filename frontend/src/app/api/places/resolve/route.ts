import { NextRequest, NextResponse } from 'next/server';
import {
  enrichParsedGoogleMapsPlace,
  searchOpenStreetMapLocations,
  type LocationResult,
} from '@/lib/locationSearch';
import {
  extractUrlAndShareTitle,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
} from '@/lib/placeParser';

export const runtime = 'nodejs';

const MAX_REDIRECT_HOPS = 6;
const ipBuckets = new Map<string, { windowStart: number; count: number }>();
const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 60;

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
const USER_AGENT =
  'Mozilla/5.0 (compatible; WanderSync/1.0; +https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app)';

const ALLOWED_REDIRECT_HOST_RE =
  /^(?:maps\.app\.goo\.gl|goo\.gl|(?:www\.|maps\.)?google\.(?:com|[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2}))$/i;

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

function extractRedirectOrMetaFromHtml(html: string): {
  expandedUrl?: string;
  ogTitle?: string;
} {
  let expandedUrl: string | undefined;
  let ogTitle: string | undefined;

  const refreshMatch = html.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i
  );
  if (refreshMatch?.[1]) {
    expandedUrl = decodeHtmlEntities(refreshMatch[1]);
  }

  if (!expandedUrl) {
    const canonicalMatch = html.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i
    );
    if (canonicalMatch?.[1]) {
      expandedUrl = decodeHtmlEntities(canonicalMatch[1]);
    }
  }

  if (!expandedUrl) {
    const ogUrlMatch = html.match(
      /<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i
    );
    if (ogUrlMatch?.[1]) {
      expandedUrl = decodeHtmlEntities(ogUrlMatch[1]);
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

  return { expandedUrl, ogTitle };
}

/**
 * Safely expand shortened maps.app.goo.gl / goo.gl/maps links hop-by-hop,
 * enforcing Google Maps host allowlisting on every redirect to prevent SSRF.
 */
async function expandShortGoogleMapsUrl(shortUrl: string): Promise<{
  finalUrl: string;
  ogTitle?: string;
}> {
  let currentUrl = shortUrl;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop += 1) {
    if (!isAllowedGoogleMapsUrl(currentUrl)) {
      throw new Error('Unsupported redirect target for Google Maps link.');
    }

    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*',
        'Accept-Language': 'en',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) break;
      const nextUrl = new URL(location, currentUrl).toString();
      // Sometimes Google redirects to consent.google.com?continue=<maps_url>
      try {
        const nextParsed = new URL(nextUrl);
        const continueParam = nextParsed.searchParams.get('continue');
        if (continueParam && isAllowedGoogleMapsUrl(continueParam)) {
          currentUrl = continueParam;
          continue;
        }
      } catch {
        // Ignore malformed continue param
      }
      currentUrl = nextUrl;
      continue;
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('text/html')) {
      const html = (await res.text()).slice(0, 65_536);
      const { expandedUrl, ogTitle } = extractRedirectOrMetaFromHtml(html);
      if (
        expandedUrl &&
        expandedUrl !== currentUrl &&
        isAllowedGoogleMapsUrl(expandedUrl)
      ) {
        return { finalUrl: expandedUrl, ogTitle };
      }
      return { finalUrl: currentUrl, ogTitle };
    }

    break;
  }

  return { finalUrl: currentUrl };
}

function normalizeResolvedPlace(place: LocationResult | null) {
  if (!place) return null;
  const hasCoords = Number.isFinite(place.lat) && Number.isFinite(place.lng);
  return {
    id: place.id,
    name: place.name,
    address: place.address,
    lat: hasCoords ? place.lat : undefined,
    lng: hasCoords ? place.lng : undefined,
    placeId: place.placeId || '',
    types: place.types,
    source: place.source ?? 'osm',
  };
}

export async function POST(req: NextRequest) {
  if (!allowRequest(req)) {
    return NextResponse.json(
      { error: 'Too many location requests. Please pause briefly.', place: null },
      { status: 429 }
    );
  }

  let body: { input?: string };
  try {
    body = (await req.json()) as { input?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const input = typeof body.input === 'string' ? body.input.trim() : '';
  if (!input || input.length > 2048) {
    return NextResponse.json({ error: 'Provide a location or Google Maps URL.' }, { status: 400 });
  }

  try {
    // 1. Google Maps URL (including shortened maps.app.goo.gl / goo.gl/maps) or bare ChIJ Place ID
    if (isGoogleMapsUrlInput(input) || /^ChIJ[\w-]+$/.test(input)) {
      const { shareTitle } = extractUrlAndShareTitle(input);
      let parsed = parseGoogleMapsUrl(input);
      let ogTitle: string | undefined;

      if (parsed.kind === 'short' && parsed.shortUrl) {
        const expanded = await expandShortGoogleMapsUrl(parsed.shortUrl);
        ogTitle = expanded.ogTitle;
        parsed = parseGoogleMapsUrl(expanded.finalUrl);
      }

      const enriched = await enrichParsedGoogleMapsPlace(parsed, {
        isServer: true,
        fallbackTitle: shareTitle || ogTitle,
      });

      if (!enriched) {
        return NextResponse.json(
          {
            error:
              'Could not extract a place from that Google Maps link. Try typing the place name instead.',
            place: null,
          },
          { status: 422 }
        );
      }

      return NextResponse.json({ place: normalizeResolvedPlace(enriched) });
    }

    // 2. Plain text address / place name lookup (used on save when user typed manually)
    const results = await searchOpenStreetMapLocations(input, {
      isServer: true,
      limit: 1,
    });
    return NextResponse.json({ place: normalizeResolvedPlace(results[0] ?? null) });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Could not resolve that location right now.';
    return NextResponse.json({ error: message, place: null }, { status: 502 });
  }
}
