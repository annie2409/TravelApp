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
  /** How place candidates were produced. */
  extractMode: 'gemini' | 'heuristic';
  /** Gemini model id when extractMode is gemini. */
  geminiModel?: string;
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

const NOTE_CUE_RE =
  /\b(must[-\s]?(?:see|do|try|visit|eat)|don'?t\s+miss|worth\s+(?:a\s+)?(?:visit|seeing|trying)|famous\s+for|known\s+for|iconic|highlight|tip:|pro\s*tip|recommend(?:ed)?|try\s+the|best\s+(?:view|spot|place)|special(?:ty)?|hidden\s+gem|go\s+early|arrive\s+early|book\s+ahead)\b/i;

const MAX_NOTE_LEN = 280;

function cleanName(raw: string): string {
  return raw
    .replace(/[#|@_]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '')
    .trim();
}

function cleanNotes(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|,.(]+|[.\s]+$/g, '')
    .trim();
  if (cleaned.length < 3) return undefined;
  return cleaned.slice(0, MAX_NOTE_LEN);
}

function isPlausiblePlace(name: string): boolean {
  if (name.length < 3 || name.length > 80) return false;
  const words = name.toLowerCase().split(/\s+/);
  if (words.every((w) => STOPWORDS.has(w))) return false;
  if (/^https?:/i.test(name)) return false;
  // Prefer phrases with a capital letter or multi-word proper-looking names.
  return /[A-Za-z\u00C0-\u024F]/.test(name);
}

/** Split "Place — why visit" / "Place (why)" into name + notes. */
export function splitNameAndNotes(raw: string): { name: string; notes?: string } {
  const trimmed = raw.trim();

  const paren = trimmed.match(/^(.+?)\s*\(([^)]{3,120})\)\s*$/);
  if (paren && (NOTE_CUE_RE.test(paren[2]) || paren[2].split(/\s+/).length >= 3)) {
    return { name: cleanName(paren[1]), notes: cleanNotes(paren[2]) };
  }

  const dashed = trimmed.match(/^(.+?)\s*[–—|:]\s+(.+)$/);
  if (dashed) {
    const left = cleanName(dashed[1]);
    const right = dashed[2].trim();
    // Prefer left as place when it looks like a proper name and right is rationale.
    if (
      isPlausiblePlace(left) &&
      right.length >= 3 &&
      (NOTE_CUE_RE.test(right) || right.split(/\s+/).length >= 2)
    ) {
      return { name: left, notes: cleanNotes(right) };
    }
  }

  const hyphen = trimmed.match(/^(.+?)\s+-\s+(.+)$/);
  if (hyphen) {
    const left = cleanName(hyphen[1]);
    const right = hyphen[2].trim();
    if (
      isPlausiblePlace(left) &&
      right.length >= 3 &&
      (NOTE_CUE_RE.test(right) || /^[a-z]/.test(right) || right.split(/\s+/).length >= 3)
    ) {
      return { name: left, notes: cleanNotes(right) };
    }
  }

  return { name: cleanName(trimmed) };
}

function isNoteWorthyLine(line: string): boolean {
  const t = line.trim();
  if (t.length < 8 || t.length > MAX_NOTE_LEN) return false;
  if (/^https?:/i.test(t)) return false;
  if (/^(?:(?:\d{1,2}:)?\d{1,2}:\d{2})\s+/.test(t)) return false;
  if (/^📍/.test(t)) return false;
  return NOTE_CUE_RE.test(t) || /^(?:tip|note|why|highlight)\b/i.test(t);
}

function pushCandidate(
  map: Map<string, YoutubeCandidate>,
  name: string,
  confidence: number,
  source: YoutubeCandidate['source'],
  evidence: string,
  notes?: string
) {
  const cleaned = cleanName(name);
  if (!isPlausiblePlace(cleaned)) return;
  const key = cleaned.toLowerCase();
  const note = cleanNotes(notes);
  const prev = map.get(key);
  if (!prev || confidence > prev.confidence) {
    map.set(key, {
      name: cleaned,
      confidence,
      source,
      evidence,
      notes: note ?? prev?.notes,
    });
    return;
  }
  // Keep higher-confidence row but fill missing notes from a later hit.
  if (!prev.notes && note) {
    map.set(key, { ...prev, notes: note });
  }
}

/** Heuristic location candidates from title + description (chapters, pins, maps links). */
export function extractLocationCandidates(
  title: string,
  description: string
): YoutubeCandidate[] {
  const found = new Map<string, YoutubeCandidate>();
  const lines = description.split(/\r?\n/);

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
    // Prefer the non-URL line immediately above a maps link as notes.
    let nearbyNote: string | undefined;
    const urlLineIdx = lines.findIndex((l) => l.includes(url));
    if (urlLineIdx > 0) {
      const prev = lines[urlLineIdx - 1].trim();
      if (prev && !/^https?:/i.test(prev) && prev.toLowerCase() !== label.toLowerCase()) {
        nearbyNote = prev;
      }
    }
    pushCandidate(found, label, 0.95, 'maps_url', url, nearbyNote);
  }

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    const nextNote = (() => {
      const next = lines[i + 1]?.trim();
      return next && isNoteWorthyLine(next) ? next.replace(/^[-*•]\s+/, '') : undefined;
    })();

    const chapter = trimmed.match(/^(?:(?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/);
    if (chapter) {
      const { name, notes } = splitNameAndNotes(chapter[1]);
      pushCandidate(found, name, 0.85, 'chapter', trimmed, notes ?? nextNote);
      continue;
    }

    const pin = trimmed.match(/^📍\s*(.+)$/);
    if (pin) {
      const { name, notes } = splitNameAndNotes(pin[1]);
      pushCandidate(found, name, 0.9, 'pin', trimmed, notes ?? nextNote);
      continue;
    }

    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bullet && /[A-Z\u00C0-\u024F]/.test(bullet[1])) {
      const { name, notes } = splitNameAndNotes(bullet[1]);
      pushCandidate(found, name, 0.7, 'description', trimmed, notes ?? nextNote);
      continue;
    }

    // "Place: must-see neon scramble" style free lines.
    const labeled = trimmed.match(
      /^([A-Z][\w'’\-]+(?:\s+[A-Z][\w'’\-]+){0,4})\s*:\s+(.+)$/
    );
    if (labeled && (NOTE_CUE_RE.test(labeled[2]) || labeled[2].split(/\s+/).length >= 3)) {
      pushCandidate(found, labeled[1], 0.72, 'description', trimmed, labeled[2]);
    }
  }

  const inPhrase = description.match(
    /\b(?:in|at|near|visiting|explore|exploring)\s+([A-Z][\w'’-]+(?:\s+[A-Z][\w'’-]+){0,3})/g
  );
  for (const m of inPhrase ?? []) {
    const name = m.replace(/^(?:in|at|near|visiting|explore|exploring)\s+/i, '');
    pushCandidate(found, name, 0.65, 'description', m);
  }

  // Attach sentence-level notes that mention an already-found place.
  const sentences = description
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && isNoteWorthyLine(s));
  for (const sentence of sentences) {
    for (const [key, candidate] of found) {
      if (candidate.notes) continue;
      if (sentence.toLowerCase().includes(key)) {
        // Strip the place name prefix if the sentence is "Place is famous for…"
        const stripped = sentence.replace(new RegExp(`^${candidate.name}\\s*[,:\\-–—]?\\s*`, 'i'), '');
        pushCandidate(
          found,
          candidate.name,
          candidate.confidence,
          candidate.source,
          candidate.evidence,
          stripped !== sentence ? stripped : sentence
        );
      }
    }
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
