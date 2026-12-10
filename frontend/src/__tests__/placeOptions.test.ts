import { searchPlaceOptions } from '@/lib/placeOptions';
import { googleMapsLoader } from '@/lib/maps';
import { searchLocations } from '@/lib/locationSearch';
jest.mock('@/lib/maps', () => ({ googleMapsLoader: { load: jest.fn() } }));
jest.mock('@/lib/locationSearch', () => ({ searchLocations: jest.fn() }));
const previousKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
afterEach(() => {
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = previousKey;
});
const location = {
  id: 'osm:1',
  name: 'Da Nang',
  address: 'Da Nang, Vietnam',
  lat: 16,
  lng: 108,
  placeId: '',
};
it('falls back when Google Places cannot load', async () => {
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'test-key';
  jest
    .mocked(googleMapsLoader.load)
    .mockRejectedValue(new Error('key unavailable'));
  jest.mocked(searchLocations).mockResolvedValue([location]);
  const options = await searchPlaceOptions(
    'Da Nang',
    { current: null },
    new AbortController().signal,
  );
  expect(options[0].source).toBe('osm');
  expect(await options[0].resolve()).toEqual(location);
});
it('resolves Google predictions to real Place IDs and coordinates', async () => {
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'test-key';
  jest.mocked(googleMapsLoader.load).mockResolvedValue({} as typeof google);
  const place = {
    id: 'google-id',
    displayName: 'Da Nang',
    formattedAddress: 'Da Nang, Vietnam',
    location: { lat: () => 16, lng: () => 108 },
    fetchFields: jest.fn().mockResolvedValue({}),
  };
  const token = {};
  const fetchSuggestions = jest
    .fn()
    .mockResolvedValue({
      suggestions: [
        {
          placePrediction: {
            placeId: 'google-id',
            text: { toString: () => place.formattedAddress },
            toPlace: () => place,
          },
        },
      ],
    });
  Object.assign(window, {
    google: {
      maps: {
        importLibrary: async () => ({
          AutocompleteSessionToken: class {},
          AutocompleteSuggestion: {
            fetchAutocompleteSuggestions: fetchSuggestions,
          },
        }),
      },
    },
  });
  const session = {
    current: token as google.maps.places.AutocompleteSessionToken,
  };
  const options = await searchPlaceOptions(
    'Da Nang',
    session,
    new AbortController().signal,
  );
  expect(fetchSuggestions).toHaveBeenCalledWith({
    input: 'Da Nang',
    sessionToken: token,
  });
  expect(await options[0].resolve()).toEqual({
    placeId: 'google-id',
    name: 'Da Nang',
    address: 'Da Nang, Vietnam',
    lat: 16,
    lng: 108,
  });
  expect(session.current).toBeNull();
});
