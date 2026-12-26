import {
  googleMapsLoader,
  isGoogleMapsAuthFailed,
  markGoogleMapsAuthFailed,
} from './maps';
import {
  enrichParsedGoogleMapsPlace,
  searchOpenStreetMapLocations,
} from './locationSearch';
import { isGoogleMapsUrlInput, parseGoogleMapsUrl } from './placeParser';
import type { PlaceResult } from '@/types';

export interface ResolvedPlaceResult {
  types?: string[];
  placeId: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
}

export interface PlaceOption {
  id: string;
  name: string;
  label: string;
  source: 'google' | 'osm';
  resolve: () => Promise<PlaceResult>;
}

const PLACES_CIRCUIT_STORAGE_KEY = 'ws_gmaps_places_circuit_open';
let googlePlacesCircuitOpen = false;

function isCircuitOpen(): boolean {
  if (googlePlacesCircuitOpen) return true;
  if (typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem(PLACES_CIRCUIT_STORAGE_KEY) === '1') {
        googlePlacesCircuitOpen = true;
        return true;
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }
  return false;
}

function tripCircuit(): void {
  googlePlacesCircuitOpen = true;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(PLACES_CIRCUIT_STORAGE_KEY, '1');
    } catch {
      // Ignore sessionStorage errors
    }
  }
}

export function resetPlaceOptionsStateForTests(): void {
  googlePlacesCircuitOpen = false;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(PLACES_CIRCUIT_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function tryGoogleBrowserAutocomplete(
  input: string,
  session: { current: google.maps.places.AutocompleteSessionToken | null },
  signal: AbortSignal
): Promise<PlaceOption[] | null> {
  if (
    !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    isGoogleMapsAuthFailed() ||
    isCircuitOpen()
  ) {
    return null;
  }

  try {
    await withTimeout(googleMapsLoader.load(), 1800);
    if (signal.aborted || isGoogleMapsAuthFailed()) return null;

    // 1. Prefer Places API (New) AutocompleteSuggestion when enabled
    if (typeof google !== 'undefined' && google.maps?.importLibrary) {
      try {
        const placesLib = (await withTimeout(
          google.maps.importLibrary('places'),
          1500
        )) as google.maps.PlacesLibrary & {
          AutocompleteSuggestion?: {
            fetchAutocompleteSuggestions: (req: {
              input: string;
              sessionToken?: google.maps.places.AutocompleteSessionToken;
            }) => Promise<{
              suggestions?: Array<{
                placePrediction?: {
                  placeId: string;
                  text: { toString: () => string };
                  mainText?: { toString: () => string };
                  toPlace: () => {
                    id: string;
                    displayName?: string;
                    types?: string[];
                    formattedAddress?: string;
                    location?: { lat: () => number; lng: () => number };
                    fetchFields: (opts: { fields: string[] }) => Promise<unknown>;
                  };
                };
              }>;
            }>;
          };
        };

        if (placesLib.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
          session.current ??= new placesLib.AutocompleteSessionToken();
          const { suggestions = [] } = await withTimeout(
            placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
              input,
              sessionToken: session.current ?? undefined,
            }),
            1500
          );
          const options: PlaceOption[] = [];
          for (const item of suggestions) {
            const prediction = item.placePrediction;
            if (!prediction) continue;
            const fullLabel = prediction.text.toString();
            const mainName =
              prediction.mainText?.toString() ||
              fullLabel.split(',')[0]?.trim() ||
              fullLabel;
            options.push({
              id: prediction.placeId,
              name: mainName,
              label: fullLabel,
              source: 'google',
              resolve: async () => {
                const place = prediction.toPlace();
                await place.fetchFields({
                  fields: ['id', 'displayName', 'formattedAddress', 'location', 'types'],
                });
                session.current = null;
                if (!place.location) {
                  throw new Error(
                    'This place has no map location. Please choose another result.'
                  );
                }
                return {
                  types: place.types,
                  placeId: place.id,
                  name: place.displayName || mainName,
                  address: place.formattedAddress || place.displayName || fullLabel,
                  lat: place.location.lat(),
                  lng: place.location.lng(),
                };
              },
            });
          }
          if (options.length > 0) return options;
        }
      } catch {
        // Fall through to Legacy AutocompleteService or circuit breaker
      }
    }

    // 2. Fallback to Legacy Places AutocompleteService if available
    if (
      typeof google !== 'undefined' &&
      google.maps?.places?.AutocompleteService &&
      !isGoogleMapsAuthFailed()
    ) {
      const service = new google.maps.places.AutocompleteService();
      session.current ??= new google.maps.places.AutocompleteSessionToken();
      const predictions = await withTimeout(
        new Promise<google.maps.places.AutocompletePrediction[]>((resolve, reject) => {
          service.getPlacePredictions(
            { input, sessionToken: session.current ?? undefined },
            (res, status) => {
              if (status === google.maps.places.PlacesServiceStatus.OK && res) {
                resolve(res);
              } else if (status === google.maps.places.PlacesServiceStatus.ZERO_RESULTS) {
                resolve([]);
              } else {
                if (
                  status === google.maps.places.PlacesServiceStatus.REQUEST_DENIED ||
                  status === google.maps.places.PlacesServiceStatus.OVER_QUERY_LIMIT
                ) {
                  markGoogleMapsAuthFailed();
                  tripCircuit();
                }
                reject(new Error(String(status)));
              }
            }
          );
        }),
        1500
      );

      if (predictions.length > 0) {
        return predictions.map((pred) => {
          const mainName =
            pred.structured_formatting?.main_text ||
            pred.description.split(',')[0]?.trim() ||
            pred.description;
          return {
            id: pred.place_id,
            name: mainName,
            label: pred.description,
            source: 'google' as const,
            resolve: async () => {
              const detailsService = new google.maps.places.PlacesService(
                document.createElement('div')
              );
              const details = await new Promise<google.maps.places.PlaceResult>(
                (resolve, reject) => {
                  detailsService.getDetails(
                    {
                      placeId: pred.place_id,
                      fields: ['place_id', 'name', 'formatted_address', 'geometry', 'types'],
                      sessionToken: session.current ?? undefined,
                    },
                    (place, status) => {
                      session.current = null;
                      if (
                        status === google.maps.places.PlacesServiceStatus.OK &&
                        place?.geometry?.location
                      ) {
                        resolve(place);
                      } else {
                        reject(
                          new Error('Could not load coordinates for this location.')
                        );
                      }
                    }
                  );
                }
              );
              return {
                types: details.types,
                placeId: details.place_id || pred.place_id,
                name: details.name || mainName,
                address: details.formatted_address || pred.description,
                lat: details.geometry!.location!.lat(),
                lng: details.geometry!.location!.lng(),
              };
            },
          };
        });
      }
    }

    // Trip circuit breaker if Google returned nothing due to key restriction
    tripCircuit();
  } catch {
    tripCircuit();
  }

  return null;
}

export async function searchPlaceOptions(
  input: string,
  session: { current: google.maps.places.AutocompleteSessionToken | null },
  signal: AbortSignal
): Promise<PlaceOption[]> {
  const trimmed = input.trim();
  if (trimmed.length < 2 || isGoogleMapsUrlInput(trimmed) || /^https?:\/\//i.test(trimmed)) {
    return [];
  }

  // 1. Browser Google Places SDK (when configured with a valid browser key)
  const googleOptions = await tryGoogleBrowserAutocomplete(trimmed, session, signal);
  if (googleOptions && googleOptions.length > 0) {
    return googleOptions;
  }
  if (signal.aborted) return [];

  // 2. Same-origin Next.js Places proxy (/api/places/autocomplete)
  try {
    const res = await fetch(
      `/api/places/autocomplete?q=${encodeURIComponent(trimmed)}`,
      { signal }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        results?: Array<{
          id: string;
          name: string;
          address: string;
          lat: number;
          lng: number;
          placeId?: string;
          types?: string[];
          source?: 'google' | 'osm';
        }>;
      };
      if (Array.isArray(json.results)) {
        return json.results.map((loc) => ({
          id: loc.id,
          name: loc.name,
          label: loc.address,
          source: loc.source === 'google' ? 'google' : 'osm',
          resolve: async () => ({
            types: loc.types,
            placeId: loc.placeId ?? '',
            name: loc.name,
            address: loc.address,
            lat: loc.lat,
            lng: loc.lng,
          }),
        }));
      }
    }
  } catch (err) {
    if (signal.aborted) return [];
    // Fall through to direct client search
    void err;
  }

  if (signal.aborted) return [];

  // 3. Direct client OpenStreetMap fallback (Photon -> Nominatim)
  const locations = await searchOpenStreetMapLocations(trimmed, { signal });
  return locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    label: loc.address,
    source: 'osm',
    resolve: async () => ({
      types: loc.types,
      placeId: loc.placeId,
      name: loc.name,
      address: loc.address,
      lat: loc.lat,
      lng: loc.lng,
    }),
  }));
}

/**
 * Resolve a pasted Google Maps link (full, @lat,lng/query, or shortened
 * maps.app.goo.gl / goo.gl/maps) OR a plain-text location string on save.
 */
export async function resolvePlaceFromInput(
  input: string,
  signal?: AbortSignal
): Promise<ResolvedPlaceResult | null> {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Server resolver (handles short-link expansion + reverse/forward geocoding)
  try {
    const res = await fetch('/api/places/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: trimmed }),
      signal,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        place?: {
          name: string;
          address: string;
          lat?: number;
          lng?: number;
          placeId?: string;
          types?: string[];
        } | null;
      };
      if (json.place) {
        return {
          types: json.place.types,
          placeId: json.place.placeId ?? '',
          name: json.place.name,
          address: json.place.address,
          lat: typeof json.place.lat === 'number' ? json.place.lat : undefined,
          lng: typeof json.place.lng === 'number' ? json.place.lng : undefined,
        };
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  // 2. Client fallback when server endpoint is unavailable
  if (isGoogleMapsUrlInput(trimmed) || /^ChIJ[\w-]+$/.test(trimmed)) {
    const parsed = parseGoogleMapsUrl(trimmed);
    if (parsed.kind === 'short') return null;
    const enriched = await enrichParsedGoogleMapsPlace(parsed, { signal }).catch(
      () => null
    );
    if (!enriched) return null;
    return {
      types: enriched.types,
      placeId: enriched.placeId,
      name: enriched.name,
      address: enriched.address,
      lat: Number.isFinite(enriched.lat) ? enriched.lat : undefined,
      lng: Number.isFinite(enriched.lng) ? enriched.lng : undefined,
    };
  }

  if (trimmed.length >= 2) {
    const matches = await searchOpenStreetMapLocations(trimmed, {
      signal,
      limit: 1,
    }).catch(() => []);
    const first = matches[0];
    if (first) {
      return {
        types: first.types,
        placeId: first.placeId,
        name: first.name,
        address: first.address,
        lat: first.lat,
        lng: first.lng,
      };
    }
  }

  return null;
}
