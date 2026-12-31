import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TripPlaces } from '@/components/places/TripPlaces';
import { fetchMapsListImport, placeListsApi, placesApi } from '@/lib/api';

jest.mock('@/lib/placeOptions', () => ({
  resolvePlaceFromInput: async () => ({ name: 'Gallery', address: 'Sydney' }),
}));

jest.mock('@/lib/api', () => ({
  fetchMapsListImport: jest.fn(),
  getApiErrorMessage: (_error: unknown, fallback: string) => fallback,
  tripListId: (userId: string, tripId: string) => userId + '/' + tripId,
  placesApi: { list: jest.fn(), importUrl: jest.fn(), importBatch: jest.fn() },
  placeListsApi: { placeIds: jest.fn(), addToTrip: jest.fn(), removeFromTrip: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(placesApi.list).mockResolvedValue({
    data: [
      { id: 'p1', name: 'Opera House', address: 'Sydney' },
      { id: 'p2', name: 'Library', address: 'Melbourne' },
    ] as Awaited<ReturnType<typeof placesApi.list>>['data'],
  });
  jest.mocked(placeListsApi.placeIds).mockResolvedValue({ data: ['p2'] });
});

it('imports from the library and removes only the trip membership', async () => {
  render(<TripPlaces userId="u" tripId="t" />);
  expect(await screen.findByText('Library')).toBeInTheDocument();
  expect(screen.queryByText('Opera House')).toBeNull();
  expect(placeListsApi.placeIds).toHaveBeenCalledWith('u/t');
  fireEvent.click(screen.getByText('Import from My Saved Places'));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sydney' } });
  expect(screen.queryByText('Library')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Add Opera House to trip' }));
  await screen.findByText('Added');
  expect(placeListsApi.addToTrip).toHaveBeenCalledWith('u', 't', 'p1');
  fireEvent.click(screen.getByText('Done'));
  fireEvent.click(screen.getByRole('button', { name: 'Remove Opera House from trip' }));
  await waitFor(() => expect(screen.queryByText('Opera House')).toBeNull());
  expect(placeListsApi.removeFromTrip).toHaveBeenCalledWith('u', 't', 'p1');
  fireEvent.click(screen.getByText('Import from My Saved Places'));
  expect(screen.getByText('Opera House')).toBeInTheDocument();
});

it('recovers the stored membership after an interrupted write', async () => {
  jest.mocked(placeListsApi.removeFromTrip).mockRejectedValueOnce(new Error('network'));
  render(<TripPlaces userId="u" tripId="t" />);
  fireEvent.click(await screen.findByText('Remove'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update');
  fireEvent.click(screen.getByText('Retry'));
  expect(await screen.findByText('Library')).toBeInTheDocument();
});

type SavedPlace = Awaited<ReturnType<typeof placesApi.list>>['data'][number];
const gallery = { id: 'p3', name: 'Gallery', address: 'Sydney', userId: 'u' } as SavedPlace;

it('imports into both private lists and retries only membership without planning an activity', async () => {
  const plan = jest.fn();
  jest.mocked(placesApi.importUrl).mockResolvedValue({ data: gallery });
  jest.mocked(placeListsApi.addToTrip).mockRejectedValueOnce(new Error('offline'));
  render(<TripPlaces userId="u" tripId="t" onPlan={plan} />);
  fireEvent.click(await screen.findByText('Import from Google Maps'));
  expect(screen.getByRole('dialog')).toHaveTextContent('Save privately to this trip and My Saved Places');
  expect(screen.queryByText('YouTube')).not.toBeInTheDocument();
  const url = 'https://maps.app.goo.gl/abc';
  fireEvent.change(screen.getByLabelText(/Place or public My Maps URL/), { target: { value: url } });
  await screen.findByDisplayValue('Gallery');
  fireEvent.click(screen.getByText('Save to trip'));
  fireEvent.click(await screen.findByText('Retry adding to trip'));
  await screen.findByRole('button', { name: 'Plan Gallery' });
  expect(placesApi.importUrl).toHaveBeenCalledTimes(1);
  expect(placesApi.importUrl).toHaveBeenCalledWith(expect.objectContaining({ url, reuseExisting: true }));
  expect(placeListsApi.addToTrip).toHaveBeenCalledTimes(2);
  expect(placeListsApi.addToTrip).toHaveBeenLastCalledWith('u', 't', ['p3']);
  expect(plan).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Gallery from trip' }));
  await waitFor(() => expect(screen.queryByText('Gallery')).toBeNull());
  fireEvent.click(screen.getByText('Import from My Saved Places'));
  expect(screen.getByText('Gallery')).toBeInTheDocument();
});

it('adds selected public map pins including existing library places without repeating writes on retry', async () => {
  const existing = { id: 'p1', name: 'Opera House' } as SavedPlace;
  jest.mocked(fetchMapsListImport).mockResolvedValue({
    candidates: [gallery, existing, { id: 'p4', name: 'Unselected' }],
  });
  jest.mocked(placesApi.importBatch).mockResolvedValue({
    data: { created: [gallery], existing: [existing], skipped: 1, failed: [] },
  });
  jest.mocked(placeListsApi.addToTrip).mockRejectedValueOnce(new Error('offline'));
  render(<TripPlaces userId="u" tripId="t" />);
  fireEvent.click(await screen.findByText('Import from Google Maps'));
  fireEvent.change(screen.getByLabelText(/Place or public My Maps URL/), {
    target: { value: 'https://www.google.com/maps/d/viewer?mid=map1' },
  });
  fireEvent.click(screen.getByText('Fetch places'));
  fireEvent.click((await screen.findAllByRole('checkbox'))[2]);
  fireEvent.click(screen.getByText('Import 2'));
  fireEvent.click(await screen.findByText('Retry adding to trip'));
  fireEvent.click(await screen.findByRole('button', { name: 'Done' }));
  expect(placesApi.importBatch).toHaveBeenCalledTimes(1);
  expect(jest.mocked(placesApi.importBatch).mock.calls[0][0].map(p => p.name)).toEqual(['Gallery', 'Opera House']);
  expect(placeListsApi.addToTrip).toHaveBeenLastCalledWith('u', 't', ['p3', 'p1']);
  expect(screen.getByText('Gallery')).toBeInTheDocument();
  expect(screen.getAllByText('Opera House')).toHaveLength(1);
  expect(screen.queryByText('Unselected')).toBeNull();
});
