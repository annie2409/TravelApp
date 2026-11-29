import { getSupabase } from '@/lib/supabase';
import type { MapsImportCandidate, MapsImportParseResult } from '@/lib/mapsImport';

export async function fetchMapsListImport(url: string): Promise<
  MapsImportParseResult & { kind?: string; mid?: string; sourceUrl?: string }
> {
  const origin = process.env.EXPO_PUBLIC_WEB_ORIGIN?.replace(/\/$/, '');
  if (!origin) {
    throw new Error(
      'Set EXPO_PUBLIC_WEB_ORIGIN to the WanderSync web host to import My Maps URLs.'
    );
  }

  const { data: sessionData } = await getSupabase().auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('Sign-in required.');

  const res = await fetch(`${origin}/api/maps/import-list`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    candidates?: MapsImportCandidate[];
    warnings?: string[];
    source?: MapsImportParseResult['source'];
    kind?: string;
    mid?: string;
    sourceUrl?: string;
  };
  if (!res.ok) {
    throw new Error(
      typeof json.error === 'string'
        ? json.error
        : 'Could not import that Maps list URL.'
    );
  }
  return {
    source: json.source ?? 'kml',
    candidates: Array.isArray(json.candidates) ? json.candidates : [],
    warnings: Array.isArray(json.warnings) ? json.warnings : [],
    kind: json.kind,
    mid: json.mid,
    sourceUrl: json.sourceUrl,
  };
}
