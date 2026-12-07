export type ParsedPlace = {
  kind: 'placeId' | 'coords' | 'short' | 'unknown';
  googlePlaceId?: string;
  name?: string;
  lat?: number;
  lng?: number;
  raw: string;
};

export type ItineraryPlaceFieldInput = {
  location: string;
  lat: string;
  lng: string;
  placeId: string;
};

export type ItineraryPlaceFields = {
  location?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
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
    const spaced = encodedName.replace(/\+/g, ' ');
    let name = spaced;
    try {
      name = decodeURIComponent(spaced);
    } catch {
      name = spaced;
    }
    const lat = parseFloat(fullMapsMatch[2]);
    const lng = parseFloat(fullMapsMatch[3]);
    return { kind: 'coords', name, lat, lng, raw };
  }

  return { kind: 'unknown', raw };
}

function parseCoordinate(
  value: string,
  label: string,
  min: number,
  max: number
): { value?: number; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) return {};

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { error: `${label} must be a number between ${min} and ${max}` };
  }
  return { value: parsed };
}

export function buildItineraryPlaceFields(
  input: ItineraryPlaceFieldInput
): { fields: ItineraryPlaceFields; error?: string } {
  const location = input.location.trim();
  const parsed = location ? parseGoogleMapsUrl(location) : null;
  const lat = parseCoordinate(input.lat, 'Latitude', -90, 90);
  const lng = parseCoordinate(input.lng, 'Longitude', -180, 180);
  if (lat.error) return { fields: {}, error: lat.error };
  if (lng.error) return { fields: {}, error: lng.error };

  const latValue = lat.value ?? parsed?.lat;
  const lngValue = lng.value ?? parsed?.lng;
  if ((latValue == null) !== (lngValue == null)) {
    return {
      fields: {},
      error: 'Add both latitude and longitude, or leave both blank',
    };
  }

  const placeId = input.placeId.trim() || parsed?.googlePlaceId || '';
  return {
    fields: {
      location: location || undefined,
      lat: latValue,
      lng: lngValue,
      placeId: placeId || undefined,
    },
  };
}

/** Compute a stable deduplication key for a place. */
export function dedupeKey(input: {
  googlePlaceId?: string | null;
  name: string;
  lat?: number | null;
  lng?: number | null;
}): string {
  if (input.googlePlaceId) {
    return `gpid:${input.googlePlaceId}`;
  }
  const normalizedName = input.name.trim().toLowerCase().replace(/\s+/g, ' ');
  const coords =
    input.lat != null && input.lng != null
      ? `${input.lat.toFixed(3)},${input.lng.toFixed(3)}`
      : 'noll';
  return `n:${normalizedName}|${coords}`;
}
