import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import PlaceSearch from '@/components/map/PlaceSearch';
import AddPlaceModal from '@/components/places/AddPlaceModal';
import CreateTripModal from '@/components/ui/CreateTripModal';
import VotingPanel from '@/components/voting/VotingPanel';
import { fetchMapsListImport, itineraryApi, placesApi, tripsApi, votingApi } from '@/lib/api';
import {
  resolvePlaceFromInput,
  searchPlaceOptions,
  type PlaceOption,
} from '@/lib/placeOptions';

jest.mock('@/lib/placeOptions', () => ({
  searchPlaceOptions: jest.fn(),
  resolvePlaceFromInput: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  fetchMapsListImport: jest.fn(),
  placeListsApi: { list: jest.fn().mockResolvedValue({ data: [] }) },
  tripsApi: { create: jest.fn(), list: jest.fn().mockResolvedValue({ data: [] }) },
  itineraryApi: { create: jest.fn(), update: jest.fn() },
  placesApi: { create: jest.fn(), importUrl: jest.fn() },
  votingApi: { create: jest.fn(), vote: jest.fn(), delete: jest.fn() },
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
}));

jest.mock('@/components/trip/TripComments', () => () => null);

const mockSearch = jest.mocked(searchPlaceOptions);
const mockResolve = jest.mocked(resolvePlaceFromInput);

const operaPlace = {
  placeId: 'ChIJ3S-JXmauEmsRUcIaWtf4MzE',
  name: 'Sydney Opera House',
  address: 'Sydney Opera House, Bennelong Point, Sydney, Australia',
  lat: -33.8567844,
  lng: 151.2152967,
};

const operaOption: PlaceOption = {
  id: 'gpid:ChIJ3S-JXmauEmsRUcIaWtf4MzE',
  name: operaPlace.name,
  label: operaPlace.address,
  source: 'osm',
  resolve: async () => operaPlace,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSearch.mockResolvedValue([operaOption]);
  mockResolve.mockResolvedValue(operaPlace);
});

it('offers YouTube, manual entry and URL-only Maps review under one Add action', async () => {
  const url = 'https://www.google.com/maps/d/viewer?mid=map1';
  jest.mocked(fetchMapsListImport).mockResolvedValue({
    candidates: [{ ...operaPlace, id: 'opera', sourceLabel: 'My Maps', confidence: 1 }],
    warnings: [],
  });
  const { container } = render(
    <AddPlaceModal onClose={jest.fn()} onCreated={jest.fn()} onImported={jest.fn()} />
  );
  expect(container.querySelector('input[type="file"]')).toBeNull();
  expect(screen.queryByText(/Takeout/i)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'YouTube' }));
  expect(screen.getByRole('textbox', { name: 'YouTube video URL' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Manual' }));
  expect(screen.getByRole('button', { name: 'Add Place' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Google Maps' }));
  fireEvent.change(screen.getByPlaceholderText(/Paste a Google Maps/), { target: { value: url } });
  fireEvent.click(screen.getByRole('button', { name: 'Fetch places' }));
  await screen.findByDisplayValue(operaPlace.name);
  expect(fetchMapsListImport).toHaveBeenCalledWith(url);
  expect(placesApi.importUrl).not.toHaveBeenCalled();
  expect(mockResolve).not.toHaveBeenCalled();
});

it('passes the in-flight map preview through to import and discards stale names', async () => {
  mockResolve.mockResolvedValueOnce(operaPlace);
  jest.mocked(placesApi.importUrl).mockResolvedValue({ data: { id: 'p1' } as never });
  render(<AddPlaceModal onClose={jest.fn()} onCreated={jest.fn()} onImported={jest.fn()} />);
  const field = screen.getByPlaceholderText(/Paste a Google Maps or Apple Maps link/);
  fireEvent.change(field, { target: { value: 'https://maps.app.goo.gl/abc' } });
  await screen.findByDisplayValue(operaPlace.name);
  await act(async () => {
    fireEvent.change(field, { target: { value: 'https://maps.apple.com/?q=Library&ll=0,10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  });
  const [request] = jest.mocked(placesApi.importUrl).mock.calls[0];
  expect(request.hint).toBeUndefined();
  await expect(request.preview).resolves.toMatchObject({ name: 'Library', lat: 0, lng: 10 });
  expect(mockResolve).toHaveBeenCalledTimes(1);
});

describe('PlaceSearch & location forms across web', () => {
  it('supports keyboard navigation in New Trip Destination', async () => {
    jest.mocked(tripsApi.create).mockResolvedValue({ data: { id: 'trip-1' } as never });
    const onCreate = jest.fn();
    render(<CreateTripModal onClose={jest.fn()} onCreate={onCreate} />);

    fireEvent.change(screen.getByPlaceholderText('e.g. Paris Summer 2025'), {
      target: { value: 'Sydney Winter' },
    });
    const destInput = screen.getByRole('combobox', { name: 'Destination' });
    fireEvent.focus(destInput);
    fireEvent.change(destInput, { target: { value: 'Sydney Opera' } });

    expect(
      await screen.findByRole('option', { name: /Sydney Opera House/i })
    ).toBeVisible();
    fireEvent.keyDown(destInput, { key: 'ArrowDown' });
    fireEvent.keyDown(destInput, { key: 'Enter' });

    await waitFor(() => expect(destInput).toHaveValue(operaPlace.address));
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Create Trip' }));
    await waitFor(() =>
      expect(tripsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ destination: operaPlace.address })
      )
    );
  });

  it('ignores stale out-of-order responses when typing quickly', async () => {
    let finishStale!: (opts: PlaceOption[]) => void;
    mockSearch
      .mockImplementationOnce(
        () =>
          new Promise((res) => {
            finishStale = res;
          })
      )
      .mockResolvedValueOnce([]);

    const view = render(<PlaceSearch value="Sydney" onChange={jest.fn()} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(1));

    fireEvent.change(input, { target: { value: 'UnknownPlaceXYZ' } });
    view.rerender(<PlaceSearch value="UnknownPlaceXYZ" onChange={jest.fn()} />);

    await act(async () => {
      finishStale([operaOption]);
    });

    expect(screen.queryByText(operaPlace.address)).toBeNull();
    expect(
      await screen.findByText('No matching locations. Try adding a city or country.')
    ).toBeVisible();
  });

  it('preserves manual location entry when suggestion lookup fails', async () => {
    mockSearch.mockRejectedValueOnce(new Error('network down'));
    const onChange = jest.fn();
    render(<PlaceSearch value="Kyoto" onChange={onChange} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);

    expect(await screen.findByRole('status')).toHaveTextContent(
      /temporarily unavailable/i
    );
    fireEvent.change(input, { target: { value: 'Kyoto Station North Exit' } });
    expect(onChange).toHaveBeenCalledWith('Kyoto Station North Exit');
  });

  it('auto-fills Title, human-readable Location, and hidden coordinates + placeId from a pasted Google Maps link in Add Activity', async () => {
    jest.mocked(itineraryApi.create).mockResolvedValue({
      data: { id: 'act-1', title: operaPlace.name } as never,
    });
    render(
      <AddItemModal
        tripId="trip-1"
        dayIndex={0}
        defaultOrder={0}
        onClose={jest.fn()}
      />
    );

    // Verify no raw coordinate or Place ID fields exist in the UI
    expect(screen.queryByText(/latitude/i)).toBeNull();
    expect(screen.queryByText(/longitude/i)).toBeNull();
    expect(screen.queryByText(/place id/i)).toBeNull();

    const locInput = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.change(locInput, {
      target: { value: 'https://maps.app.goo.gl/sydneyOperaLink' },
    });

    await waitFor(() => expect(locInput).toHaveValue(operaPlace.address));
    expect(screen.getByLabelText('Activity Name')).toHaveValue(
      operaPlace.name
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
    await waitFor(() =>
      expect(itineraryApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: operaPlace.name,
          location: operaPlace.address,
          lat: operaPlace.lat,
          lng: operaPlace.lng,
          placeId: operaPlace.placeId,
        })
      )
    );
  });

  it('uses location name when Activity Name is left blank or cleared in Add Activity, and blocks when both are empty', async () => {
    jest.mocked(itineraryApi.create).mockImplementation(async (payload) => ({
      data: {
        id: 'act-fallback',
        ...(payload as Record<string, unknown>),
      } as never,
    }));

    const onClose = jest.fn();
    const { unmount } = render(
      <AddItemModal
        tripId="trip-1"
        dayIndex={0}
        defaultOrder={0}
        onClose={onClose}
      />
    );

    // 1. Clean uncluttered Activity Name label (no "Optional with location" copy)
    expect(screen.queryByText(/optional with location/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/defaults to location name/i)).toBeNull();

    // 2. Both Activity Name and Location empty -> blocks with clear alert
    fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter an activity name or a location.'
    );
    expect(itineraryApi.create).not.toHaveBeenCalled();

    // 3. Manual location with blank Activity Name -> uses concise primary location name
    const locInput = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.change(locInput, {
      target: { value: 'Tsukiji Outer Market, Chuo City, Tokyo' },
    });
    expect(screen.getByLabelText('Activity Name')).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
    await waitFor(() =>
      expect(itineraryApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Tsukiji Outer Market',
          location: 'Tsukiji Outer Market, Chuo City, Tokyo',
          lat: operaPlace.lat,
          lng: operaPlace.lng,
        })
      )
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    // 3. Selecting an autocomplete suggestion, then clearing Activity Name -> still saves structured place.name
    jest.mocked(itineraryApi.create).mockClear();
    const sensojiOption: PlaceOption = {
      id: 'osm:W:555',
      name: 'Senso-ji Temple',
      label: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
      source: 'osm',
      resolve: async () => ({
        placeId: 'ChIJ8T1GpMGOGGARYGSgpooDWw4',
        name: 'Senso-ji Temple',
        address: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
        lat: 35.7148,
        lng: 139.7967,
      }),
    };
    mockSearch.mockResolvedValueOnce([sensojiOption]);

    render(
      <AddItemModal
        tripId="trip-1"
        dayIndex={0}
        defaultOrder={1}
        onClose={jest.fn()}
      />
    );
    const loc2 = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.focus(loc2);
    fireEvent.change(loc2, { target: { value: 'Senso-ji' } });
    fireEvent.click(
      await screen.findByRole('button', {
        name: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
      })
    );
    await waitFor(() =>
      expect(loc2).toHaveValue('2-3-1 Asakusa, Taito City, Tokyo, Japan')
    );

    // Clear Activity Name to whitespace and submit
    fireEvent.change(screen.getByLabelText('Activity Name'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));

    await waitFor(() =>
      expect(itineraryApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Senso-ji Temple',
          location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
          lat: 35.7148,
          lng: 139.7967,
        })
      )
    );
  });

  it('falls back to location name when Activity Name is cleared in EditItemModal', async () => {
    jest.mocked(itineraryApi.update).mockResolvedValue({
      data: { id: 'item-edit-1', title: 'Ichiran Shibuya' } as never,
    });
    render(
      <EditItemModal
        item={{
          id: 'item-edit-1',
          tripId: 'trip-1',
          createdById: 'u1',
          title: 'Late Dinner',
          location: 'Ichiran Shibuya, Jinnan, Tokyo',
          lat: 35.661,
          lng: 139.701,
          placeId: 'ChIJichiran',
          order: 0,
          dayIndex: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          createdBy: { id: 'u1', email: 'a@b.c', name: 'Tester' },
        }}
        onClose={jest.fn()}
      />
    );

    expect(screen.queryByText(/optional with location/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Activity Name'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() =>
      expect(itineraryApi.update).toHaveBeenCalledWith(
        'item-edit-1',
        expect.objectContaining({
          title: 'Ichiran Shibuya',
          location: 'Ichiran Shibuya, Jinnan, Tokyo',
        })
      )
    );
  });

  it('resolves coordinates in the background on save when user types a location manually without picking a suggestion', async () => {
    jest.mocked(itineraryApi.update).mockResolvedValue({
      data: { id: 'item-1', title: 'Evening Show' } as never,
    });
    render(
      <EditItemModal
        item={{
          id: 'item-1',
          tripId: 'trip-1',
          createdById: 'u1',
          title: 'Evening Show',
          location: 'Old Venue',
          lat: 10,
          lng: 20,
          placeId: 'ChIJold',
          order: 0,
          dayIndex: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          createdBy: { id: 'u1', email: 'a@b.c', name: 'Tester' },
        }}
        onClose={jest.fn()}
      />
    );

    const locInput = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.change(locInput, { target: { value: 'Sydney Opera House' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() =>
      expect(itineraryApi.update).toHaveBeenCalledWith(
        'item-1',
        expect.objectContaining({
          title: 'Evening Show',
          location: 'Sydney Opera House',
          lat: operaPlace.lat,
          lng: operaPlace.lng,
          placeId: operaPlace.placeId,
        })
      )
    );
  });

  it('hides raw lat/lng fields in AddPlaceModal and Suggest a Place while persisting hidden metadata', async () => {
    jest.mocked(placesApi.create).mockResolvedValue({
      data: { id: 'place-1', name: operaPlace.name } as never,
    });
    const { unmount } = render(
      <AddPlaceModal onClose={jest.fn()} onCreated={jest.fn()} onImported={jest.fn()} />
    );

    // URL tab has no Lat/Lng hint fields
    expect(screen.queryByPlaceholderText(/lat/i)).toBeNull();
    expect(screen.queryByPlaceholderText(/lng/i)).toBeNull();

    // Switch to Manual tab: no Latitude/Longitude inputs
    fireEvent.click(screen.getByRole('button', { name: 'Manual' }));
    expect(screen.queryByText(/latitude/i)).toBeNull();
    expect(screen.queryByText(/longitude/i)).toBeNull();

    const addrInput = screen.getByRole('combobox', { name: 'Address' });
    fireEvent.focus(addrInput);
    fireEvent.change(addrInput, { target: { value: 'Sydney Opera' } });
    fireEvent.click(
      await screen.findByRole('button', { name: operaPlace.address })
    );

    await waitFor(() => expect(addrInput).toHaveValue(operaPlace.address));
    expect(screen.getByPlaceholderText('Place name')).toHaveValue(
      operaPlace.name
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Place' }));
    await waitFor(() =>
      expect(placesApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: operaPlace.name,
          address: operaPlace.address,
          lat: operaPlace.lat,
          lng: operaPlace.lng,
          googlePlaceId: operaPlace.placeId,
        })
      )
    );
    unmount();

    // Also verify Suggest a Place
    jest.mocked(votingApi.create).mockResolvedValue({
      data: { id: 'sug-1', title: operaPlace.name, votes: [], user: { id: 'u1', name: 'T', email: 't@e.c' } } as never,
    });
    render(<VotingPanel tripId="trip-1" userId="u1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Place' }));
    expect(screen.queryByText(/optional with location/i)).toBeNull();
    const sugLoc = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.change(sugLoc, {
      target: { value: 'https://maps.app.goo.gl/sydneyOperaLink' },
    });
    await waitFor(() => expect(sugLoc).toHaveValue(operaPlace.address));
    fireEvent.click(screen.getByRole('button', { name: 'Add Suggestion' }));
    await waitFor(() =>
      expect(votingApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tripId: 'trip-1',
          title: operaPlace.name,
          location: operaPlace.address,
          lat: operaPlace.lat,
          lng: operaPlace.lng,
          placeId: operaPlace.placeId,
        })
      )
    );
  });
});
