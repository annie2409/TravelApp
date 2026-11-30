import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { suggestDayStopNotes } from '@/lib/dayPlanGemini';
import { getGeminiApiKey, GEMINI_FREE_MODEL } from '@/lib/geminiServer';

export const runtime = 'nodejs';

const recentByUser = new Map<string, number>();
const COOLDOWN_MS = 2000;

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

/**
 * Optional Gemini free-tier enrichment for day-route stop notes.
 * Algorithmic planDayRoute remains source of truth for order/times.
 */
export async function POST(req: NextRequest) {
  const userId = await requireUserId(req);
  if (!userId) {
    return NextResponse.json({ error: 'Sign-in required.' }, { status: 401 });
  }

  const last = recentByUser.get(userId) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return NextResponse.json({ error: 'Please wait a moment and try again.' }, { status: 429 });
  }
  recentByUser.set(userId, Date.now());

  if (!getGeminiApiKey()) {
    return NextResponse.json(
      {
        error: 'Gemini not configured.',
        fallback: true,
        model: GEMINI_FREE_MODEL,
        notesById: {},
      },
      { status: 200 }
    );
  }

  let body: { stops?: Array<{ id?: string; title?: string; location?: string | null }> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const stops = (body.stops ?? [])
    .filter((s): s is { id: string; title: string; location?: string | null } =>
      Boolean(s.id?.trim() && s.title?.trim())
    )
    .slice(0, 20)
    .map((s) => ({
      id: s.id.trim(),
      title: s.title.trim(),
      location: s.location ?? null,
    }));

  if (!stops.length) {
    return NextResponse.json({ error: 'Provide at least one stop.' }, { status: 400 });
  }

  const enriched = await suggestDayStopNotes(stops);
  if (!enriched) {
    return NextResponse.json({
      fallback: true,
      model: GEMINI_FREE_MODEL,
      notesById: {},
    });
  }

  return NextResponse.json({
    fallback: false,
    model: enriched.model,
    notesById: enriched.notesById,
  });
}
