import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import {
  canonicalYoutubeUrl,
  extractLocationCandidates,
  parseYoutubeVideoId,
  type YoutubeExtractResult,
} from '@/lib/youtube';
import { extractPlacesWithGemini } from '@/lib/youtubeGeminiExtract';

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

async function fetchViaDataApi(
  videoId: string,
  apiKey: string
): Promise<{ title: string; description: string; channelTitle?: string } | null> {
  const endpoint = new URL('https://www.googleapis.com/youtube/v3/videos');
  endpoint.searchParams.set('part', 'snippet');
  endpoint.searchParams.set('id', videoId);
  endpoint.searchParams.set('key', apiKey);
  const res = await fetch(endpoint.toString(), { next: { revalidate: 0 } });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    items?: Array<{
      snippet?: { title?: string; description?: string; channelTitle?: string };
    }>;
  };
  const snippet = json.items?.[0]?.snippet;
  if (!snippet?.title) return null;
  return {
    title: snippet.title,
    description: snippet.description ?? '',
    channelTitle: snippet.channelTitle,
  };
}

async function fetchViaOembed(
  videoId: string
): Promise<{ title: string; description: string; channelTitle?: string } | null> {
  const url = new URL('https://www.youtube.com/oembed');
  url.searchParams.set('url', canonicalYoutubeUrl(videoId));
  url.searchParams.set('format', 'json');
  const res = await fetch(url.toString(), { next: { revalidate: 0 } });
  if (!res.ok) return null;
  const json = (await res.json()) as { title?: string; author_name?: string };
  if (!json.title) return null;
  return {
    title: json.title,
    description: '',
    channelTitle: json.author_name,
  };
}

function mergeHeuristicNotes(
  primary: YoutubeExtractResult['candidates'],
  heuristic: YoutubeExtractResult['candidates']
): YoutubeExtractResult['candidates'] {
  const byName = new Map(heuristic.map((c) => [c.name.toLowerCase(), c]));
  return primary.map((c) => {
    if (c.notes?.trim()) return c;
    const h = byName.get(c.name.toLowerCase());
    return h?.notes ? { ...c, notes: h.notes } : c;
  });
}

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

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const videoId = body.url ? parseYoutubeVideoId(body.url) : null;
  if (!videoId) {
    return NextResponse.json(
      { error: 'Paste a valid YouTube watch, youtu.be, or Shorts URL.' },
      { status: 400 }
    );
  }

  const apiKey = process.env.YOUTUBE_DATA_API_KEY?.trim();
  let meta: { title: string; description: string; channelTitle?: string } | null = null;
  let source: YoutubeExtractResult['source'] = 'oembed';

  if (apiKey) {
    meta = await fetchViaDataApi(videoId, apiKey);
    if (meta) source = 'youtube_data_api';
  }
  if (!meta) {
    meta = await fetchViaOembed(videoId);
    source = 'oembed';
  }
  if (!meta) {
    return NextResponse.json(
      { error: 'Could not load that video. Check the URL or try again later.' },
      { status: 502 }
    );
  }

  const heuristic = extractLocationCandidates(meta.title, meta.description);
  let candidates = heuristic;
  let extractMode: YoutubeExtractResult['extractMode'] = 'heuristic';
  let geminiModel: string | undefined;

  // Prefer Gemini Developer API (Firebase AI Logic free / Spark path) for places + notes.
  const gemini = await extractPlacesWithGemini(meta.title, meta.description);
  if (gemini?.candidates.length) {
    candidates = mergeHeuristicNotes(gemini.candidates, heuristic);
    extractMode = 'gemini';
    geminiModel = gemini.model;
  }

  const payload: YoutubeExtractResult = {
    videoId,
    canonicalUrl: canonicalYoutubeUrl(videoId),
    title: meta.title,
    description: meta.description,
    channelTitle: meta.channelTitle,
    source,
    extractMode,
    geminiModel,
    candidates,
  };

  return NextResponse.json(payload);
}
