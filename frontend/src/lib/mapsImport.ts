import { dedupeKey, parseGoogleMapsUrl } from '@/lib/placeParser';

export type MapsImportCandidate = {
  id: string;
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  googlePlaceId?: string;
  importSourceUrl?: string;
  sourceLabel: string;
  confidence: number;
};

export type MapsImportParseResult = {
  source: 'takeout-json' | 'kml' | 'csv' | 'plain-urls' | 'empty';
  title?: string;
  candidates: MapsImportCandidate[];
  warnings: string[];
};

export type MapsListUrlKind = 'my-maps' | 'maps-list' | 'short' | 'unknown';

export type MapsListUrlInfo = {
  kind: MapsListUrlKind;
  mid?: string;
  url: string;
};

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

function asFinite(n: unknown): number | undefined {
  const v = typeof n === 'number' ? n : typeof n === 'string' ? Number(n) : NaN;
  return Number.isFinite(v) ? v : undefined;
}

function cleanName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const name = value.trim().replace(/\s+/g, ' ');
  return name || undefined;
}

function extractPlaceId(url?: string): string | undefined {
  if (!url) return undefined;
  const parsed = parseGoogleMapsUrl(url);
  return parsed.googlePlaceId;
}

function pushCandidate(
  list: MapsImportCandidate[],
  seen: Set<string>,
  input: Omit<MapsImportCandidate, 'id'> & { id?: string }
): void {
  const name = cleanName(input.name);
  if (!name) return;
  const key = dedupeKey({
    googlePlaceId: input.googlePlaceId,
    name,
    lat: input.lat,
    lng: input.lng,
  });
  if (seen.has(key)) return;
  seen.add(key);
  list.push({
    id: input.id ?? nextId('c'),
    name,
    address: cleanName(input.address),
    lat: input.lat,
    lng: input.lng,
    googlePlaceId: input.googlePlaceId,
    importSourceUrl: input.importSourceUrl,
    sourceLabel: input.sourceLabel,
    confidence: input.confidence,
  });
}

/** Detect My Maps / Maps list / short share URLs. */
export function classifyMapsListUrl(input: string): MapsListUrlInfo {
  const url = input.trim();
  if (!url) return { kind: 'unknown', url };

  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(url)) {
    return { kind: 'short', url };
  }

  const midMatch =
    url.match(/[?&]mid=([^&]+)/i) ||
    url.match(/\/maps\/d\/(?:u\/\d+\/)?(?:edit|viewer|embed)\/([-\w]+)/i);
  if (midMatch || /\/maps\/d\//i.test(url)) {
    const mid = midMatch ? decodeURIComponent(midMatch[1]) : undefined;
    return { kind: 'my-maps', mid, url };
  }

  if (
    /google\.[^/]+\/maps/i.test(url) &&
    (/\/lists?\//i.test(url) || /data=.*!4m/i.test(url) || /place_id=/i.test(url) === false)
  ) {
    if (/\/maps\/place\//i.test(url) || /place_id=/i.test(url)) {
      return { kind: 'unknown', url };
    }
    return { kind: 'maps-list', url };
  }

  return { kind: 'unknown', url };
}

export function myMapsKmlUrl(mid: string): string {
  return `https://www.google.com/maps/d/kml?forcekml=1&mid=${encodeURIComponent(mid)}`;
}

function parseTakeoutJson(text: string, warnings: string[]): MapsImportCandidate[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  const candidates: MapsImportCandidate[] = [];
  const seen = new Set<string>();

  const features = Array.isArray((data as { features?: unknown })?.features)
    ? ((data as { features: unknown[] }).features)
    : Array.isArray(data)
      ? (data as unknown[])
      : null;

  if (!features) {
    throw new Error(
      'Expected a Google Takeout Saved Places GeoJSON FeatureCollection (or an array of features).'
    );
  }

  for (const feature of features) {
    if (!feature || typeof feature !== 'object') continue;
    const f = feature as {
      geometry?: { type?: string; coordinates?: unknown };
      properties?: Record<string, unknown>;
    };
    const props = f.properties ?? {};
    const location =
      props.Location && typeof props.Location === 'object'
        ? (props.Location as Record<string, unknown>)
        : props.location && typeof props.location === 'object'
          ? (props.location as Record<string, unknown>)
          : props;

    const mapsUrl =
      cleanName(props['Google Maps URL']) ||
      cleanName(props.google_maps_url) ||
      cleanName(props.url) ||
      cleanName(location['Google Maps URL']) ||
      cleanName(location.google_maps_url);

    const name =
      cleanName(location.name) ||
      cleanName(location.Name) ||
      cleanName(props.name) ||
      cleanName(props.Title) ||
      (mapsUrl ? parseGoogleMapsUrl(mapsUrl).name : undefined);

    let lat = asFinite(location.lat) ?? asFinite(location.latitude);
    let lng = asFinite(location.lng) ?? asFinite(location.longitude);

    const coords = f.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      lng = lng ?? asFinite(coords[0]);
      lat = lat ?? asFinite(coords[1]);
    }

    if (!name && mapsUrl) {
      const parsed = parseGoogleMapsUrl(mapsUrl);
      pushCandidate(candidates, seen, {
        name: parsed.name || 'Imported place',
        lat: lat ?? parsed.lat,
        lng: lng ?? parsed.lng,
        googlePlaceId: parsed.googlePlaceId,
        address: cleanName(location.address) || cleanName(location.Address),
        importSourceUrl: mapsUrl,
        sourceLabel: 'Takeout JSON',
        confidence: parsed.googlePlaceId ? 0.95 : 0.75,
      });
      continue;
    }

    if (!name) {
      warnings.push('Skipped a Takeout row with no place name.');
      continue;
    }

    pushCandidate(candidates, seen, {
      name,
      lat,
      lng,
      address: cleanName(location.address) || cleanName(location.Address) || cleanName(props.address),
      googlePlaceId: extractPlaceId(mapsUrl),
      importSourceUrl: mapsUrl,
      sourceLabel: 'Takeout JSON',
      confidence: extractPlaceId(mapsUrl) ? 0.95 : lat != null && lng != null ? 0.9 : 0.7,
    });
  }

  return candidates;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseKml(text: string, warnings: string[]): MapsImportCandidate[] {
  const candidates: MapsImportCandidate[] = [];
  const seen = new Set<string>();
  const placemarkRe = /<Placemark\b[\s\S]*?<\/Placemark>/gi;
  const marks = text.match(placemarkRe) ?? [];
  if (marks.length === 0) {
    throw new Error('No Placemark entries found in that KML.');
  }

  for (const block of marks) {
    const nameMatch = block.match(/<name>([\s\S]*?)<\/name>/i);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);
    const coordsMatch = block.match(/<coordinates>\s*([^<\s]+)/i);
    const hrefMatch =
      block.match(/<href>(https?:\/\/[^<]+)<\/href>/i) ||
      block.match(/(https?:\/\/(?:www\.)?google\.[^\s<"']+maps[^\s<"']+)/i);

    const name = nameMatch ? cleanName(decodeXmlEntities(nameMatch[1])) : undefined;
    const description = descMatch ? decodeXmlEntities(descMatch[1]) : undefined;
    const address =
      cleanName(description?.replace(/<[^>]+>/g, ' ')) ||
      undefined;
    let lat: number | undefined;
    let lng: number | undefined;
    if (coordsMatch) {
      const parts = coordsMatch[1].split(',');
      lng = asFinite(parts[0]);
      lat = asFinite(parts[1]);
    }
    const importSourceUrl = hrefMatch ? cleanName(hrefMatch[1]) : undefined;
    if (!name) {
      warnings.push('Skipped a KML placemark with no name.');
      continue;
    }
    pushCandidate(candidates, seen, {
      name,
      address,
      lat,
      lng,
      googlePlaceId: extractPlaceId(importSourceUrl),
      importSourceUrl,
      sourceLabel: 'KML',
      confidence: extractPlaceId(importSourceUrl) ? 0.95 : 0.88,
    });
  }

  return candidates;
}

function parseCsv(text: string, warnings: string[]): MapsImportCandidate[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV needs a header row and at least one place.');
  }

  const parseRow = (line: string): string[] => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const headers = parseRow(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) => {
    for (const n of names) {
      const i = headers.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };

  const nameIdx = idx(['title', 'name', 'place', 'place name']);
  const urlIdx = idx(['url', 'google maps url', 'maps url', 'website']);
  const addressIdx = idx(['address', 'location', 'formatted address']);
  const latIdx = idx(['lat', 'latitude', 'y']);
  const lngIdx = idx(['lng', 'lon', 'long', 'longitude', 'x']);
  const commentIdx = idx(['comment', 'note', 'notes', 'description']);

  if (nameIdx < 0 && urlIdx < 0) {
    throw new Error('CSV needs a Title/Name or URL column (Google Takeout / Maps export).');
  }

  const candidates: MapsImportCandidate[] = [];
  const seen = new Set<string>();

  for (const line of lines.slice(1)) {
    const cells = parseRow(line);
    const url = urlIdx >= 0 ? cells[urlIdx] : undefined;
    const parsed = url ? parseGoogleMapsUrl(url) : undefined;
    const name =
      (nameIdx >= 0 ? cleanName(cells[nameIdx]) : undefined) ||
      parsed?.name ||
      (commentIdx >= 0 ? cleanName(cells[commentIdx]) : undefined);
    if (!name) {
      warnings.push('Skipped a CSV row with no place name.');
      continue;
    }
    pushCandidate(candidates, seen, {
      name,
      address: addressIdx >= 0 ? cleanName(cells[addressIdx]) : undefined,
      lat: latIdx >= 0 ? asFinite(cells[latIdx]) : parsed?.lat,
      lng: lngIdx >= 0 ? asFinite(cells[lngIdx]) : parsed?.lng,
      googlePlaceId: parsed?.googlePlaceId,
      importSourceUrl: url,
      sourceLabel: 'CSV',
      confidence: parsed?.googlePlaceId ? 0.95 : 0.8,
    });
  }

  return candidates;
}

function parsePlainUrls(text: string, warnings: string[]): MapsImportCandidate[] {
  const candidates: MapsImportCandidate[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const parsed = parseGoogleMapsUrl(line);
    if (parsed.kind === 'unknown' && !/^https?:\/\//i.test(line)) {
      pushCandidate(candidates, seen, {
        name: line,
        sourceLabel: 'Plain text',
        confidence: 0.55,
      });
      continue;
    }
    if (parsed.kind === 'unknown') {
      warnings.push(`Could not parse: ${line.slice(0, 80)}`);
      continue;
    }
    const name = parsed.name || (parsed.kind === 'placeId' ? undefined : undefined);
    if (!name && !parsed.googlePlaceId) {
      warnings.push(`Needs a place name hint: ${line.slice(0, 80)}`);
      continue;
    }
    pushCandidate(candidates, seen, {
      name: name || 'Imported place',
      lat: parsed.lat,
      lng: parsed.lng,
      googlePlaceId: parsed.googlePlaceId,
      importSourceUrl: line,
      sourceLabel: 'URL list',
      confidence: parsed.googlePlaceId ? 0.95 : 0.7,
    });
  }
  return candidates;
}

/** Parse Takeout JSON, KML, CSV, or newline-separated Maps URLs / names. */
export function parseMapsImportText(text: string, filename?: string): MapsImportParseResult {
  seq = 0;
  const trimmed = text.trim();
  const warnings: string[] = [];
  if (!trimmed) {
    return { source: 'empty', candidates: [], warnings: ['Nothing to import.'] };
  }

  const lowerName = (filename ?? '').toLowerCase();
  const looksJson =
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    lowerName.endsWith('.json');
  const looksKml =
    /<kml[\s>]/i.test(trimmed) ||
    /<placemark[\s>]/i.test(trimmed) ||
    lowerName.endsWith('.kml') ||
    lowerName.endsWith('.xml');
  const looksCsv =
    lowerName.endsWith('.csv') ||
    (!looksJson &&
      !looksKml &&
      trimmed.includes(',') &&
      /title|name|url|address|latitude/i.test(trimmed.split(/\r?\n/, 1)[0] ?? ''));

  let source: MapsImportParseResult['source'];
  let candidates: MapsImportCandidate[];

  if (looksJson) {
    source = 'takeout-json';
    candidates = parseTakeoutJson(trimmed, warnings);
  } else if (looksKml) {
    source = 'kml';
    candidates = parseKml(trimmed, warnings);
  } else if (looksCsv) {
    source = 'csv';
    candidates = parseCsv(trimmed, warnings);
  } else {
    source = 'plain-urls';
    candidates = parsePlainUrls(trimmed, warnings);
  }

  return {
    source,
    title: filename,
    candidates,
    warnings,
  };
}

export function candidateToPlacePayload(c: MapsImportCandidate): Record<string, unknown> {
  return {
    name: c.name,
    address: c.address,
    lat: c.lat,
    lng: c.lng,
    googlePlaceId: c.googlePlaceId,
    importSourceUrl: c.importSourceUrl,
    tags: ['google-maps'],
  };
}
