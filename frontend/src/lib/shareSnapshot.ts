import type { ItineraryItem, SharedTripItem, SharedTripPreview, Trip } from '@/types';

const SNAPSHOT_PREFIX = 's1.';

interface CompactStop {
  i: string;
  t: string;
  l?: string | null;
  la?: number | null;
  ln?: number | null;
  p?: string | null;
  d?: string | null;
  st?: string | null;
  et?: string | null;
  tz?: string | null;
  tzm?: boolean | null;
  n?: string | null;
  o: number;
  di: number;
  c?: string | null;
  s?: string | null;
  tm?: string | null;
}

interface CompactSnapshot {
  v: 1;
  id: string;
  n: string;
  ds?: string | null;
  dt?: string | null;
  sd?: string | null;
  ed?: string | null;
  on: string;
  mc: number;
  it: CompactStop[];
}

function toBase64Url(input: string): string {
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(input);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  return Buffer.from(input, 'utf8').toString('base64url');
}

function fromBase64Url(encoded: string): string {
  if (typeof TextDecoder !== 'undefined') {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(encoded, 'base64url').toString('utf8');
}

/**
 * Self-contained read-only preview fallback used ONLY if `trip.shareToken`
 * has not yet been populated by the database migration. Never includes
 * `inviteCode`, `shareToken`, member emails, or chat messages.
 */
export function encodeFallbackShareToken(
  trip: Trip,
  items: ItineraryItem[] = []
): string {
  const payload: CompactSnapshot = {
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
  return `${SNAPSHOT_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function isFallbackShareToken(token: string): boolean {
  return token.trim().startsWith(SNAPSHOT_PREFIX);
}

export function decodeFallbackShareToken(token: string): SharedTripPreview | null {
  const trimmed = token.trim();
  if (!trimmed.startsWith(SNAPSHOT_PREFIX)) return null;
  try {
    const raw = fromBase64Url(trimmed.slice(SNAPSHOT_PREFIX.length));
    const parsed = JSON.parse(raw) as Partial<CompactSnapshot>;
    if (parsed.v !== 1 || typeof parsed.id !== 'string' || typeof parsed.n !== 'string') {
      return null;
    }
    const itineraryItems: SharedTripItem[] = Array.isArray(parsed.it)
      ? parsed.it
          .filter((item): item is CompactStop => Boolean(item && typeof item.i === 'string' && typeof item.t === 'string'))
          .map((item) => ({
            id: item.i,
            tripId: parsed.id!,
            title: item.t,
            location: item.l ?? null,
            lat: typeof item.la === 'number' ? item.la : null,
            lng: typeof item.ln === 'number' ? item.ln : null,
            placeId: item.p ?? null,
            date: item.d ?? null,
            startTime: item.st ?? null,
            endTime: item.et ?? null,
            timeZone: typeof item.tz === 'string' ? item.tz : null,
            timeZoneManual: typeof item.tzm === 'boolean' ? item.tzm : null,
            notes: item.n ?? null,
            order: typeof item.o === 'number' ? item.o : 0,
            dayIndex: typeof item.di === 'number' ? item.di : 0,
            category: item.c ?? null,
            status: item.s ?? null,
            transportMode: item.tm ?? null,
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

export function resolveTripShareToken(trip: Trip, items: ItineraryItem[] = []): string {
  if (typeof trip.shareToken === 'string' && trip.shareToken.trim().length > 0) {
    return trip.shareToken.trim();
  }
  return encodeFallbackShareToken(trip, items);
}

export function buildTripShareUrl(origin: string, shareToken: string): string {
  return `${origin.replace(/\/$/, '')}/share/${encodeURIComponent(shareToken)}`;
}

export function buildTripInviteUrl(origin: string, inviteCode: string): string {
  return `${origin.replace(/\/$/, '')}/join/${encodeURIComponent(inviteCode)}`;
}

export type ParsedTripLink =
  | { kind: 'share'; token: string }
  | { kind: 'invite'; code: string };

/**
 * Parse a pasted Collaborator Invite link, Shared Read-Only link, or legacy invite token.
 */
export function parseTripLinkInput(value: string): ParsedTripLink | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const shareMatch = trimmed.match(/\/share\/([^/?#\s]+)/i);
  if (shareMatch?.[1]) {
    try {
      return { kind: 'share', token: decodeURIComponent(shareMatch[1]) };
    } catch {
      return { kind: 'share', token: shareMatch[1] };
    }
  }

  const joinMatch = trimmed.match(/\/join\/([^/?#\s]+)/i);
  if (joinMatch?.[1]) {
    try {
      return { kind: 'invite', code: decodeURIComponent(joinMatch[1]) };
    } catch {
      return { kind: 'invite', code: joinMatch[1] };
    }
  }

  if (isFallbackShareToken(trimmed)) {
    return { kind: 'share', token: trimmed };
  }

  return { kind: 'invite', code: trimmed };
}
