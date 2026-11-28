export type ParsedPlace = {
  kind: 'placeId' | 'coords' | 'short' | 'unknown';
  googlePlaceId?: string;
  name?: string;
  lat?: number;
  lng?: number;
  raw: string;
};

/** Parse a Google Maps URL or Place ID string into a structured ParsedPlace. */
export function parseGoogleMapsUrl(input: string): ParsedPlace {
  const raw = input.trim();

  if (/^ChIJ[\w-]+$/.test(raw)) {
    return { kind: 'placeId', googlePlaceId: raw, raw };
  }

  const placeIdParam = raw.match(/[?&]place_id=(ChIJ[\w-]+)/);
  if (placeIdParam) {
    return { kind: 'placeId', googlePlaceId: placeIdParam[1], raw };
  }

  const dataPattern = raw.match(/!1s(ChIJ[\w-]+)/);
  if (dataPattern) {
    return { kind: 'placeId', googlePlaceId: dataPattern[1], raw };
  }

  if (/https?:\/\/maps\.app\.goo\.gl\//.test(raw)) {
    return { kind: 'short', raw };
  }

  const fullMapsMatch = raw.match(
    /https?:\/\/(?:www\.)?google\.com\/maps\/place\/([^/@]+)\/@(-?\d+\.?\d*),(-?\d+\.?\d*)/
  );
  if (fullMapsMatch) {
    const encodedName = fullMapsMatch[1];
    const name = decodeURIComponent(encodedName.replace(/\+/g, ' '));
    const lat = parseFloat(fullMapsMatch[2]);
    const lng = parseFloat(fullMapsMatch[3]);
    return { kind: 'coords', name, lat, lng, raw };
  }

  return { kind: 'unknown', raw };
}
