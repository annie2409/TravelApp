import { NextRequest, NextResponse } from 'next/server';
import { fetchPlaceHours } from '@/lib/placeHoursServer';
import { googleVenueId, MAX_HOURS_LOOKUPS } from '@/lib/services/placeHours';

export const runtime = 'nodejs';

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  const authorization = req.headers.get('authorization');
  if (!authorization?.match(/^Bearer \S+$/)) return reply({ error: 'Sign-in required.' }, 401);
  const body = await req.json().catch(() => null);
  const { tripId, placeIds } = body ?? {};
  if (typeof tripId !== 'string' || !tripId || tripId.length > 255 ||
    !Array.isArray(placeIds) || !placeIds.length || placeIds.length > MAX_HOURS_LOOKUPS ||
    !placeIds.every(googleVenueId)) return reply({ error: 'Invalid place selection.' }, 400);

  const ids = [...new Set<string>(placeIds)];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const configured = process.env.PLACES_QUOTA_PROJECT || process.env.GOOGLE_PLACES_SERVER_API_KEY ||
    process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!url || !key || !configured) return reply({ error: 'Hours unavailable.' }, 503);
  try {
    // PostgREST verifies the caller's JWT. The RPC checks membership and reserves
    // the exact IDs against shared limits before any Google request is allowed.
    const reservation = await fetch(url + '/rest/v1/rpc/reserve_place_hours', {
      method: 'POST', signal: AbortSignal.timeout(2200), cache: 'no-store', redirect: 'error',
      headers: { authorization, apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ trip_id: tripId, place_ids: ids }),
    });
    if (!reservation.ok) return reply({ error: 'Hours unavailable.' }, reservation.status);
    const allowed: unknown = await reservation.json();
    if (!Array.isArray(allowed)) throw new Error('Invalid reservation');
    const granted = ids.filter(id => allowed.includes(id));
    return reply({ hours: await fetchPlaceHours(granted), limited: granted.length < ids.length });
  } catch {
    return reply({ error: 'Hours unavailable.' }, 503);
  }
}
