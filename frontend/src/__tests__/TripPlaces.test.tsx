import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TripPlaces } from '@/components/places/TripPlaces';
import { placeListsApi, placesApi } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  tripListId: (userId: string, tripId: string) => userId + '/' + tripId,
  placesApi: { list: jest.fn() },
  placeListsApi: { placeIds: jest.fn(), addToTrip: jest.fn(), removeFromTrip: jest.fn() },
}));

beforeEach(() => {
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
