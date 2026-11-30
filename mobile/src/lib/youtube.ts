export type YoutubeCandidate = {
  name: string;
  confidence: number;
  source: 'maps_url' | 'chapter' | 'pin' | 'description' | 'title' | 'hashtag';
  evidence: string;
  /** Short why-visit / must-see rationale from nearby description context. */
  notes?: string;
};

export type YoutubeExtractResult = {
  videoId: string;
  canonicalUrl: string;
  title: string;
  description: string;
  channelTitle?: string;
  source: 'youtube_data_api' | 'oembed';
  extractMode?: 'gemini' | 'heuristic';
  geminiModel?: string;
  candidates: YoutubeCandidate[];
};

const VIDEO_ID_RE = /^[\w-]{11}$/;

export function parseYoutubeVideoId(input: string): string | null {
  const raw = input.trim();
  if (VIDEO_ID_RE.test(raw)) return raw;
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0]?.split('?')[0];
      return id && VIDEO_ID_RE.test(id) ? id : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') {
        const id = parts[1]?.split('?')[0];
        return id && VIDEO_ID_RE.test(id) ? id : null;
      }
      const v = u.searchParams.get('v');
      return v && VIDEO_ID_RE.test(v) ? v : null;
    }
  } catch {
    return null;
  }
  return null;
}
