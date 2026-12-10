import { googleMapsLoader } from './maps';
import { searchLocations } from './locationSearch';
import type { PlaceResult } from '@/types';

export interface PlaceOption {
  id: string;
  label: string;
  source: 'google' | 'osm';
  resolve: () => Promise<PlaceResult>;
}

export async function searchPlaceOptions(
  input: string,
  session: { current: google.maps.places.AutocompleteSessionToken | null },
  signal: AbortSignal,
): Promise<PlaceOption[]> {
  if (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
    try {
      await googleMapsLoader.load();
      if (signal.aborted) return [];
      const { AutocompleteSessionToken, AutocompleteSuggestion } =
        (await google.maps.importLibrary(
          'places',
        )) as google.maps.PlacesLibrary;
      session.current ??= new AutocompleteSessionToken();
      const { suggestions } =
        await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: session.current,
        });
      const options: PlaceOption[] = [];
      for (const suggestion of suggestions) {
        const prediction = suggestion.placePrediction;
        if (!prediction) continue;
        options.push({
          id: prediction.placeId,
          label: prediction.text.toString(),
          source: 'google',
          resolve: async () => {
            const place = prediction.toPlace();
            await place.fetchFields({
              fields: ['id', 'displayName', 'formattedAddress', 'location'],
            });
            if (!place.location)
              throw new Error(
                'This place has no map location. Please choose another result.',
              );
            session.current = null;
            return {
              placeId: place.id,
              name: place.displayName || prediction.text.toString(),
              address:
                place.formattedAddress ||
                place.displayName ||
                prediction.text.toString(),
              lat: place.location.lat(),
              lng: place.location.lng(),
            };
          },
        });
      }
      if (options.length) return options;
    } catch {
      // Keep worldwide location entry available if the Google key or service fails.
    }
  }
  if (signal.aborted) return [];
  const locations = await searchLocations(input, signal);
  return locations.map((location) => ({
    id: location.id,
    label: location.address,
    source: 'osm',
    resolve: async () => location,
  }));
}
