import {
  extractLocationCandidates,
  parseYoutubeVideoId,
  splitNameAndNotes,
} from '../lib/youtube';

describe('parseYoutubeVideoId', () => {
  it('parses watch URLs', () => {
    expect(parseYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ'
    );
  });

  it('parses youtu.be', () => {
    expect(parseYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12')).toBe('dQw4w9WgXcQ');
  });

  it('parses Shorts', () => {
    expect(parseYoutubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ'
    );
  });

  it('rejects junk', () => {
    expect(parseYoutubeVideoId('https://example.com/watch?v=abc')).toBeNull();
  });
});

describe('splitNameAndNotes', () => {
  it('splits em-dash rationale', () => {
    expect(splitNameAndNotes('Shibuya Crossing — must-see neon scramble')).toEqual({
      name: 'Shibuya Crossing',
      notes: 'must-see neon scramble',
    });
  });

  it('splits parenthetical rationale', () => {
    expect(splitNameAndNotes('Senso-ji Temple (oldest temple in Tokyo)')).toEqual({
      name: 'Senso-ji Temple',
      notes: 'oldest temple in Tokyo',
    });
  });
});

describe('extractLocationCandidates', () => {
  it('picks chapters and pins with higher confidence', () => {
    const candidates = extractLocationCandidates(
      'Tokyo Travel Vlog',
      '0:00 Intro\n1:20 Shibuya Crossing\n📍 Senso-ji Temple\nVisit Kyoto next'
    );
    const names = candidates.map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(['Shibuya Crossing', 'Senso-ji Temple']));
    const shibuya = candidates.find((c) => c.name === 'Shibuya Crossing');
    expect(shibuya?.confidence).toBeGreaterThanOrEqual(0.85);
  });

  it('associates inline notes from chapter and pin lines', () => {
    const candidates = extractLocationCandidates(
      'Tokyo Travel Vlog',
      [
        '1:20 Shibuya Crossing - must-see neon scramble',
        '📍 Senso-ji Temple — oldest temple in Tokyo',
        '- TeamLab Planets (book ahead for tickets)',
      ].join('\n')
    );

    expect(candidates.find((c) => c.name === 'Shibuya Crossing')?.notes).toMatch(/neon scramble/i);
    expect(candidates.find((c) => c.name === 'Senso-ji Temple')?.notes).toMatch(/oldest temple/i);
    expect(candidates.find((c) => c.name === 'TeamLab Planets')?.notes).toMatch(/book ahead/i);
  });

  it('associates a following tip line as notes', () => {
    const candidates = extractLocationCandidates(
      'Osaka Food Guide',
      '📍 Dotonbori\nTip: try the takoyaki at the canal — don\'t miss the night lights'
    );
    const doton = candidates.find((c) => c.name === 'Dotonbori');
    expect(doton?.notes).toMatch(/takoyaki|don'?t miss/i);
  });

  it('attaches sentence notes that mention a found place', () => {
    const candidates = extractLocationCandidates(
      'Kyoto Highlights',
      '2:10 Fushimi Inari\nFushimi Inari is famous for thousands of vermillion torii gates.'
    );
    const fushimi = candidates.find((c) => c.name === 'Fushimi Inari');
    expect(fushimi?.notes).toMatch(/torii|famous for/i);
  });

  it('keeps place names when splitting notes so persistence can attach notes', () => {
    const candidates = extractLocationCandidates(
      'Osaka',
      '📍 Dotonbori - try the takoyaki, must-see night lights'
    );
    const d = candidates.find((c) => c.name === 'Dotonbori');
    expect(d).toBeTruthy();
    expect(d?.notes).toMatch(/takoyaki|must-see/i);
  });
});

describe('geminiServer free-tier gate', () => {
  const original = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  });

  it('returns no_key without calling the network', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    const { generateGeminiJson } = await import('../lib/geminiServer');
    const result = await generateGeminiJson<{ places: unknown[] }>({
      system: 'test',
      user: 'test',
      schema: { type: 'OBJECT', properties: {} },
    });
    expect(result).toEqual({ ok: false, reason: 'no_key' });
  });
});
