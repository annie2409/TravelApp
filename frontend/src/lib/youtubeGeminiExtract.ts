import { generateGeminiJson } from '@/lib/geminiServer';
import type { YoutubeCandidate } from '@/lib/youtube';

const PLACE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    places: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          notes: { type: 'STRING', nullable: true },
          confidence: { type: 'NUMBER', nullable: true },
        },
        required: ['name'],
      },
    },
  },
  required: ['places'],
} as const;

type GeminiPlacesPayload = {
  places?: Array<{ name?: string; notes?: string | null; confidence?: number | null }>;
};

const SYSTEM = `You extract travel places from a YouTube video title and description.
Return JSON only matching the schema. For each place include a short notes string
(what is special, worth visiting, must-do / must-see) when the text supports it.
Prefer real place / POI names. Skip sponsors, CTAs, and generic filler.
Confidence is 0–1. Cap at 25 places. Keep notes under 200 characters.`;

export async function extractPlacesWithGemini(
  title: string,
  description: string
): Promise<{ candidates: YoutubeCandidate[]; model: string } | null> {
  const clippedDesc = description.slice(0, 12_000);
  const result = await generateGeminiJson<GeminiPlacesPayload>({
    system: SYSTEM,
    user: `Title: ${title}\n\nDescription:\n${clippedDesc || '(empty)'}`,
    schema: PLACE_SCHEMA as unknown as Record<string, unknown>,
    temperature: 0.15,
    maxOutputTokens: 2048,
  });

  if (!result.ok) return null;

  const candidates: YoutubeCandidate[] = [];
  for (const p of result.data.places ?? []) {
    const name = (p.name ?? '').trim();
    if (name.length < 2 || name.length > 80) continue;
    const notes = (p.notes ?? '').trim().slice(0, 280) || undefined;
    const confidence =
      typeof p.confidence === 'number' && Number.isFinite(p.confidence)
        ? Math.min(1, Math.max(0.4, p.confidence))
        : 0.8;
    candidates.push({
      name,
      confidence,
      source: 'description',
      evidence: 'gemini',
      notes,
    });
  }

  if (!candidates.length) return null;
  return { candidates: candidates.slice(0, 40), model: result.model };
}
