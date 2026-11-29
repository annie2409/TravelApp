export type YoutubeCandidate = {
  name: string;
  confidence: number;
  source: 'maps_url' | 'chapter' | 'pin' | 'description' | 'title' | 'hashtag';
  evidence: string;
};

export type YoutubeExtractResult = {
  videoId: string;
  canonicalUrl: string;
  title: string;
  description: string;
  channelTitle?: string;
  source: 'youtube_data_api' | 'oembed';
  candidates: YoutubeCandidate[];
};

const VIDEO_ID_RE = /^[\w-]{11}$/;

/** Parse watch / youtu.be / Shorts / embed / live URLs (and bare ids). */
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

export function canonicalYoutubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'your', 'our', 'best',
  'travel', 'vlog', 'guide', 'day', 'days', 'trip', 'shorts', 'short', 'video',
  'things', 'todo', 'to-do', 'visit', 'visiting', 'exploring', 'explore',
  'food', 'hotel', 'hotels', 'flight', 'flights', 'intro', 'outro', 'subscribe',
  'like', 'comment', 'watch', 'full', 'ultimate', 'perfect', 'amazing',
]);

function cleanName(raw: string): string {
  return raw
    .replace(/[#|@_]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '')
    .trim();
}

function isPlausiblePlace(name: string): boolean {
  if (name.length < 3 || name.length > 80) return false;
  const words = name.toLowerCase().split(/\s+/);
  if (words.every((w) => STOPWORDS.has(w))) return false;
  if (/^https?:/i.test(name)) return false;
  // Prefer phrases with a capital letter or multi-word proper-looking names.
  return /[A-Za-z\u00C0-\u024F]/.test(name);
}

function pushCandidate(
  map: Map<string, YoutubeCandidate>,
  name: string,
  confidence: number,
  source: YoutubeCandidate['source'],
  evidence: string
) {
  const cleaned = cleanName(name);
  if (!isPlausiblePlace(cleaned)) return;
  const key = cleaned.toLowerCase();
  const prev = map.get(key);
  if (!prev || confidence > prev.confidence) {
    map.set(key, { name: cleaned, confidence, source, evidence });
  }
}

/** Heuristic location candidates from title + description (chapters, pins, maps links). */
export function extractLocationCandidates(
  title: string,
  description: string
): YoutubeCandidate[] {
  const found = new Map<string, YoutubeCandidate>();

  const maps = description.match(
    /https?:\/\/(?:maps\.app\.goo\.gl\/[^\s)]+|www\.google\.[^\s/]+\/maps[^\s)]+)/gi
  );
  for (const url of maps ?? []) {
    let label = 'Google Maps place';
    try {
      const path = new URL(url).pathname;
      const placeSeg = path.split('/').find((p) => p && p !== 'maps' && p !== 'place');
      if (placeSeg && placeSeg !== 'search') {
        label = decodeURIComponent(placeSeg.replace(/\+/g, ' '));
      }
    } catch {
      /* keep default */
    }
    pushCandidate(found, label, 0.95, 'maps_url', url);
  }

  for (const line of description.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const chapter = trimmed.match(/^(?:(?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/);
    if (chapter) {
      pushCandidate(found, chapter[1], 0.85, 'chapter', trimmed);
      continue;
    }

    const pin = trimmed.match(/^📍\s*(.+)$/);
    if (pin) {
      pushCandidate(found, pin[1], 0.9, 'pin', trimmed);
      continue;
    }

    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bullet && /[A-Z\u00C0-\u024F]/.test(bullet[1])) {
      pushCandidate(found, bullet[1].split(/[–—|(-]/)[0], 0.7, 'description', trimmed);
    }
  }

  const inPhrase = description.match(
    /\b(?:in|at|near|visiting|explore|exploring)\s+([A-Z][\w'’-]+(?:\s+[A-Z][\w'’-]+){0,3})/g
  );
  for (const m of inPhrase ?? []) {
    const name = m.replace(/^(?:in|at|near|visiting|explore|exploring)\s+/i, '');
    pushCandidate(found, name, 0.65, 'description', m);
  }

  for (const tag of title.match(/#[\w\u00C0-\u024F]+/g) ?? []) {
    pushCandidate(found, tag.slice(1).replace(/([a-z])([A-Z])/g, '$1 $2'), 0.5, 'hashtag', tag);
  }

  // Title segments split on common separators — lowest confidence.
  for (const part of title.split(/[|\-–—:]/)) {
    const cleaned = cleanName(part);
    if (cleaned.split(/\s+/).length >= 1 && /[A-Z\u00C0-\u024F]/.test(cleaned)) {
      const withoutNoise = cleaned
        .replace(/\b(vlog|travel|guide|shorts?|day\s*\d+)\b/gi, '')
        .trim();
      if (withoutNoise) pushCandidate(found, withoutNoise, 0.55, 'title', title);
    }
  }

  return [...found.values()].sort((a, b) => b.confidence - a.confidence).slice(0, 40);
}
