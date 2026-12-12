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
import { itineraryApi, placesApi, tripsApi, votingApi } from '@/lib/api';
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
  tripsApi: { create: jest.fn() },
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
    expect(screen.getByPlaceholderText('e.g. Visit Eiffel Tower')).toHaveValue(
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
      <AddPlaceModal onClose={jest.fn()} onCreated={jest.fn()} />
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
