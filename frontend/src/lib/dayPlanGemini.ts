import { generateGeminiJson } from '@/lib/geminiServer';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    stops: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          notes: { type: 'STRING', nullable: true },
        },
        required: ['id'],
      },
    },
  },
  required: ['stops'],
} as const;

type Payload = {
  stops?: Array<{ id?: string; notes?: string | null }>;
};

/**
 * Optional free-tier Gemini pass: short visit notes for day-route stops.
 * Callers must keep the algorithmic order from planDayRoute; this only fills notes.
 */
export async function suggestDayStopNotes(
  stops: Array<{ id: string; title: string; location?: string | null }>
): Promise<{ notesById: Record<string, string>; model: string } | null> {
  if (!stops.length) return null;

  const result = await generateGeminiJson<Payload>({
    system: `You write brief must-see / worth-visiting notes for itinerary stops.
Return JSON only. Keep each notes string under 160 characters. Skip stops you cannot enrich.`,
    user: JSON.stringify(
      stops.map((s) => ({ id: s.id, title: s.title, location: s.location ?? null })),
      null,
      2
    ),
    schema: SCHEMA as unknown as Record<string, unknown>,
    temperature: 0.3,
    maxOutputTokens: 1536,
  });

  if (!result.ok) return null;

  const notesById: Record<string, string> = {};
  for (const row of result.data.stops ?? []) {
    const id = row.id?.trim();
    const notes = row.notes?.trim();
    if (id && notes) notesById[id] = notes.slice(0, 280);
  }
  if (!Object.keys(notesById).length) return null;
  return { notesById, model: result.model };
}
