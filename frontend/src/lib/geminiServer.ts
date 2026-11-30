/**
 * Server-only Gemini Developer API client (Firebase AI Logic free / Spark path).
 *
 * Uses GEMINI_API_KEY (or GOOGLE_API_KEY) — never expose to the browser.
 * Default model: gemini-3.5-flash-lite (billing not required on Gemini Developer API).
 *
 * Free-tier constraints:
 * - Explicit RPM / TPM / RPD quotas (project-level); 429 on exceed → callers must fall back.
 * - Free-tier prompts/responses may be used to improve Google products (per Google AI terms).
 * - Do not link Cloud Billing for this path; Blaze + prepaid is a different paid tier.
 */

export const GEMINI_FREE_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

const GENERATE_URL = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export function getGeminiApiKey(): string | null {
  const key =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  return key || null;
}

export type GeminiJsonResult<T> = {
  ok: true;
  data: T;
  model: string;
} | {
  ok: false;
  reason: 'no_key' | 'http_error' | 'rate_limited' | 'parse_error' | 'empty';
  status?: number;
  detail?: string;
};

type SchemaObject = Record<string, unknown>;

export async function generateGeminiJson<T>(args: {
  system: string;
  user: string;
  schema: SchemaObject;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<GeminiJsonResult<T>> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return { ok: false, reason: 'no_key' };

  const model = args.model ?? GEMINI_FREE_MODEL;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.timeoutMs ?? 20_000);

  try {
    const res = await fetch(`${GENERATE_URL(model)}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: args.system }] },
        contents: [{ role: 'user', parts: [{ text: args.user }] }],
        generationConfig: {
          temperature: args.temperature ?? 0.2,
          maxOutputTokens: args.maxOutputTokens ?? 2048,
          responseMimeType: 'application/json',
          responseSchema: args.schema,
        },
      }),
    });

    if (res.status === 429) {
      return { ok: false, reason: 'rate_limited', status: 429 };
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return {
        ok: false,
        reason: 'http_error',
        status: res.status,
        detail: detail.slice(0, 400),
      };
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text.trim()) return { ok: false, reason: 'empty' };

    try {
      const data = JSON.parse(text) as T;
      return { ok: true, data, model };
    } catch {
      return { ok: false, reason: 'parse_error', detail: text.slice(0, 400) };
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: 'http_error', detail };
  } finally {
    clearTimeout(timer);
  }
}
