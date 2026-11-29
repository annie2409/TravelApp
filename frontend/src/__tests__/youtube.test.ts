import {
  extractLocationCandidates,
  parseYoutubeVideoId,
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
});
