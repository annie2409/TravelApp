import type { ItineraryItem } from '@/types/itinerary';
import type { SharedTripItem, SharedTripPreview, Trip } from '@/types/trip';

const DEFAULT_WEB_ORIGIN =
  'https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app';
const SNAPSHOT_PREFIX = 's1.';
const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function resolveWebOrigin(explicitOrigin?: string): string {
  const raw =
    explicitOrigin?.trim() ||
    process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim() ||
    DEFAULT_WEB_ORIGIN;
  return raw.replace(/\/$/, '');
}

export function buildInviteUrl(code: string): string {
  return `wandersync://join/${encodeURIComponent(code)}`;
}

export function buildShareUrl(shareToken: string): string {
  return `wandersync://share/${encodeURIComponent(shareToken)}`;
}

export function buildWebShareUrl(
  shareToken: string,
  webOrigin?: string
): string {
  return `${resolveWebOrigin(webOrigin)}/share/${encodeURIComponent(shareToken)}`;
}

export function buildWebInviteUrl(
  code: string,
  webOrigin?: string
): string {
  return `${resolveWebOrigin(webOrigin)}/join/${encodeURIComponent(code)}`;
}

/** Extract invite code from a path, URL, or raw code. */
export function extractInviteCode(value: string): string {
  const urlMatch = value.match(/\/join\/([^/?#\s]+)/i);
  if (urlMatch?.[1]) {
    try {
      return decodeURIComponent(urlMatch[1]);
    } catch {
      return urlMatch[1];
    }
  }
  return value.trim();
}

export function extractShareToken(value: string): string | null {
  const trimmed = value.trim();
  const urlMatch = trimmed.match(/\/share\/([^/?#\s]+)/i);
  if (urlMatch?.[1]) {
    try {
      return decodeURIComponent(urlMatch[1]);
    } catch {
      return urlMatch[1];
    }
  }
  if (trimmed.startsWith(SNAPSHOT_PREFIX)) return trimmed;
  return null;
}

export type ParsedTripLink =
  | { kind: 'share'; token: string }
  | { kind: 'invite'; code: string };

export function parseTripLinkInput(value: string): ParsedTripLink | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const shareToken = extractShareToken(trimmed);
  if (shareToken) return { kind: 'share', token: shareToken };
  const inviteCode = extractInviteCode(trimmed);
  if (!inviteCode) return null;
  return { kind: 'invite', code: inviteCode };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = i + 1 < bytes.length ? (bytes[i + 1] ?? 0) : 0;
    const b2 = i + 2 < bytes.length ? (bytes[i + 2] ?? 0) : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(triple >> 18) & 0x3f];
    out += B64_ALPHABET[(triple >> 12) & 0x3f];
    if (i + 1 < bytes.length) out += B64_ALPHABET[(triple >> 6) & 0x3f];
    if (i + 2 < bytes.length) out += B64_ALPHABET[triple & 0x3f];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const clean = encoded.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i] ?? '');
    const c1 = B64_ALPHABET.indexOf(clean[i + 1] ?? '');
    const c2 = i + 2 < clean.length ? B64_ALPHABET.indexOf(clean[i + 2] ?? '') : -1;
    const c3 = i + 3 < clean.length ? B64_ALPHABET.indexOf(clean[i + 3] ?? '') : -1;
    if (c0 < 0 || c1 < 0) throw new Error('Invalid base64url');
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (c3 >= 0) bytes.push(((c2 & 0x03) << 6) | c3);
  }
  return new Uint8Array(bytes);
}

export function isFallbackShareToken(token: string): boolean {
  return token.trim().startsWith(SNAPSHOT_PREFIX);
}

export function encodeFallbackShareToken(
  trip: Trip,
  items: ItineraryItem[] = []
): string {
  const payload = {
    v: 1,
    id: trip.id,
    n: trip.name,
    ds: trip.description ?? null,
    dt: trip.destination ?? null,
    sd: trip.startDate ?? null,
    ed: trip.endDate ?? null,
    on: trip.owner?.name || 'Trip organizer',
    mc: Math.max(trip.members?.length || 1, 1),
    it: items.slice(0, 40).map((item) => ({
      i: item.id,
      t: item.title,
      l: item.location ?? null,
      la: item.lat ?? null,
      ln: item.lng ?? null,
      p: item.placeId ?? null,
      d: item.date ?? null,
      st: item.startTime ?? null,
      et: item.endTime ?? null,
      tz: item.timeZone ?? null,
      tzm: item.timeZoneManual ?? null,
      n: item.notes ? item.notes.slice(0, 180) : null,
      o: item.order,
      di: item.dayIndex,
      c: item.category ?? null,
      s: item.status ?? null,
      tm: item.transportMode ?? null,
    })),
  };
  return `${SNAPSHOT_PREFIX}${bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  )}`;
}

export function decodeFallbackShareToken(token: string): SharedTripPreview | null {
  const trimmed = token.trim();
  if (!trimmed.startsWith(SNAPSHOT_PREFIX)) return null;
  try {
    const text = new TextDecoder().decode(
      base64UrlToBytes(trimmed.slice(SNAPSHOT_PREFIX.length))
    );
    const parsed = JSON.parse(text) as {
      v?: number;
      id?: string;
      n?: string;
      ds?: string | null;
      dt?: string | null;
      sd?: string | null;
      ed?: string | null;
      on?: string;
      mc?: number;
      it?: Array<Record<string, unknown>>;
    };
    if (parsed.v !== 1 || typeof parsed.id !== 'string' || typeof parsed.n !== 'string') {
      return null;
    }
    const itineraryItems: SharedTripItem[] = Array.isArray(parsed.it)
      ? parsed.it
          .filter((it) => typeof it.i === 'string' && typeof it.t === 'string')
          .map((it) => ({
            id: it.i as string,
            tripId: parsed.id!,
            title: it.t as string,
            location: typeof it.l === 'string' ? it.l : null,
            lat: typeof it.la === 'number' ? it.la : null,
            lng: typeof it.ln === 'number' ? it.ln : null,
            placeId: typeof it.p === 'string' ? it.p : null,
            date: typeof it.d === 'string' ? it.d : null,
            startTime: typeof it.st === 'string' ? it.st : null,
            endTime: typeof it.et === 'string' ? it.et : null,
            timeZone: typeof it.tz === 'string' ? it.tz : null,
            timeZoneManual: typeof it.tzm === 'boolean' ? it.tzm : null,
            notes: typeof it.n === 'string' ? it.n : null,
            order: typeof it.o === 'number' ? it.o : 0,
            dayIndex: typeof it.di === 'number' ? it.di : 0,
            category: typeof it.c === 'string' ? it.c : null,
            status: typeof it.s === 'string' ? it.s : null,
            transportMode: typeof it.tm === 'string' ? it.tm : null,
          }))
      : [];

    return {
      id: parsed.id,
      name: parsed.n,
      description: parsed.ds ?? null,
      destination: parsed.dt ?? null,
      startDate: parsed.sd ?? null,
      endDate: parsed.ed ?? null,
      coverImage: null,
      ownerName: typeof parsed.on === 'string' && parsed.on.trim() ? parsed.on : 'Trip organizer',
      memberCount: typeof parsed.mc === 'number' && parsed.mc > 0 ? parsed.mc : 1,
      isMember: false,
      requestStatus: null,
      itineraryItems,
      isSnapshotFallback: true,
    };
  } catch {
    return null;
  }
}

export function resolveTripShareToken(
  trip: Trip,
  items: ItineraryItem[] = []
): string {
  if (typeof trip.shareToken === 'string' && trip.shareToken.trim().length > 0) {
    return trip.shareToken.trim();
  }
  return encodeFallbackShareToken(trip, items);
}
