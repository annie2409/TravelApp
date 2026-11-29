import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import {
  classifyMapsListUrl,
  myMapsKmlUrl,
  parseMapsImportText,
} from '@/lib/mapsImport';

export const runtime = 'nodejs';

const recentByUser = new Map<string, number>();
const COOLDOWN_MS = 1500;

async function requireUserId(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user?.id) return null;
  return data.user.id;
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId(req);
  if (!userId) {
    return NextResponse.json({ error: 'Sign-in required.' }, { status: 401 });
  }

  const last = recentByUser.get(userId) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return NextResponse.json(
      { error: 'Please wait a moment before importing again.' },
      { status: 429 }
    );
  }

  let body: { url?: string };
  try {
    body = (await req.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return NextResponse.json({ error: 'Provide a Maps list or My Maps URL.' }, { status: 400 });
  }

  const info = classifyMapsListUrl(url);
  if (info.kind === 'unknown') {
    return NextResponse.json(
      {
        error:
          'That does not look like a My Maps or shared list URL. Upload Takeout JSON/KML instead, or paste a My Maps link with mid=.',
      },
      { status: 400 }
    );
  }

  if (info.kind === 'maps-list' || info.kind === 'short') {
    return NextResponse.json(
      {
        error:
          'Google Maps Saved list share links cannot be fetched server-side without scraping. Export the list via Google Takeout (Saved Places.json) or My Maps → KML, then upload the file.',
        kind: info.kind,
      },
      { status: 422 }
    );
  }

  if (!info.mid) {
    return NextResponse.json(
      { error: 'Could not find a My Maps mid= id in that URL.' },
      { status: 400 }
    );
  }

  recentByUser.set(userId, Date.now());

  const kmlEndpoint = myMapsKmlUrl(info.mid);
  let kmlText = '';
  try {
    const res = await fetch(kmlEndpoint, {
      headers: { Accept: 'application/vnd.google-earth.kml+xml,application/xml,text/xml,*/*' },
      redirect: 'follow',
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            'Could not download that My Maps KML. Confirm the map is public and try again, or export KML manually.',
        },
        { status: 502 }
      );
    }
    kmlText = await res.text();
  } catch {
    return NextResponse.json(
      { error: 'Network error fetching My Maps KML.' },
      { status: 502 }
    );
  }

  try {
    const parsed = parseMapsImportText(kmlText, 'mymaps.kml');
    return NextResponse.json({
      kind: 'my-maps',
      mid: info.mid,
      sourceUrl: url,
      kmlUrl: kmlEndpoint,
      ...parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not parse My Maps KML.';
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
