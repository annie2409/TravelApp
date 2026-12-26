import { extractUrlAndShareTitle, isGoogleMapsUrlInput, parseGoogleMapsUrl } from './placeParser.ts';

export type MapPreview = {
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  placeId?: string;
  types?: string[];
};

// Public My Maps links go through batch review, including links sent via Share.
export function myMapsUrl(input: string): string | undefined {
  const { url } = extractUrlAndShareTitle(input);
  if (!url || !isGoogleMapsUrlInput(url)) return;
  try {
    const link = new URL(url);
    if (/^\/maps\/d\//i.test(link.pathname) || link.searchParams.has('mid')) return url;
  } catch {
    return;
  }
}

type Resolve = (input: string, signal?: AbortSignal) => Promise<MapPreview | null>;

// Only the existing Google resolver can follow redirects. Read other map
// providers' labels and pins locally, retaining the original link for opaque IDs.
export async function previewMapLink(input: string, resolve: Resolve, signal?: AbortSignal): Promise<MapPreview | null> {
  const { url, shareTitle } = extractUrlAndShareTitle(input);
  if (!url) return null;
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.username || link.password) return null;
  if (isGoogleMapsUrlInput(url)) {
    const parsed = parseGoogleMapsUrl(input);
    const result = await resolve(input, signal).catch(() => null);
    return {
      name: result?.name || parsed.name || '',
      address: result?.address || '',
      lat: result?.lat ?? parsed.lat,
      lng: result?.lng ?? parsed.lng,
      types: result?.types,
      placeId: result?.placeId || parsed.googlePlaceId,
    };
  }

  const params = link.searchParams;
  const query = params.get('q') || params.get('query') || '';
  const address = params.get('address') || '';
  const pin = params.get('coordinate') || params.get('ll') || params.get('center') ||
    (params.has('mlat') && params.has('mlon') ? params.get('mlat') + ',' + params.get('mlon') : query);
  const coords = pin.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  const name = params.get('name') || shareTitle || (coords && pin === query ? '' : query) || address;
  if (coords && Math.abs(Number(coords[1])) <= 90 && Math.abs(Number(coords[2])) <= 180) {
    return { name: name || 'Pinned location', address, lat: Number(coords[1]), lng: Number(coords[2]) };
  }
  return { name, address };
}
