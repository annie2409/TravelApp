import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CalendarAgenda from '@/components/itinerary/CalendarAgenda';
import { placeListsApi, placesApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';
import type { ItineraryItem, Place, Trip } from '@/types';

jest.mock('@/components/trip/TripComments', () => () => null);
jest.mock('@/lib/api', () => ({
  placesApi: { list: jest.fn(), importBatch: jest.fn() },
  tripListId: (user: string, trip: string) => user + '/' + trip,
  placeListsApi: { placeIds: jest.fn(), addToTrip: jest.fn() },
}));

const owner = { id: 'u', name: 'Traveler', email: 'traveler@example.test' };
const trip: Trip = {
  id: 'trip', name: 'Trip', startDate: '2027-03-11', endDate: '2027-03-12',
  owner, ownerId: owner.id, members: [], inviteCode: 'X', createdAt: '', updatedAt: '',
};
const stop: ItineraryItem = {
  id: 'a', title: 'Gallery', location: 'Main Street', category: 'Attraction', placeId: 'g1',
  dayIndex: 0, order: 0, tripId: trip.id, createdBy: owner, createdById: owner.id,
  createdAt: '', updatedAt: '', notes: 'Private note', budget: 50,
};
const place: Place = {
  id: 'p', name: 'Gallery', address: 'Main Street', userId: 'u', googlePlaceId: 'g1',
  hoursOverride: false, dedupeKey: 'gpid:g1', createdAt: '', updatedAt: '',
};

function show(items: ItineraryItem[], library: Place[] = []) {
  jest.mocked(placesApi.list).mockResolvedValue({
    data: library.map(entry => ({ ...entry, _count: { notes: 0 } })),
  });
  useTripStore.getState().setItems(items);
  render(<CalendarAgenda trip={trip} userId={owner.id}
    onAddItem={jest.fn()} onEditItem={jest.fn()} onDeleteItem={jest.fn()} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  useTripStore.getState().reset();
  jest.mocked(placeListsApi.placeIds).mockResolvedValue({ data: [] });
});

it('reuses a library place across days and opens Saved on a second press without deleting', async () => {
  show([stop, { ...stop, title: 'Late visit', id: 'b', dayIndex: 1 }], [place]);
  const heart = screen.getByRole('button', { name: 'Save Gallery to my trip places' });
  await waitFor(() => expect(heart).toBeEnabled());
  fireEvent.click(heart);
  fireEvent.click(await screen.findByRole('button', { name: 'View Late visit in saved places' }));
  expect(useTripStore.getState().activeTab).toBe('saved');
  expect(placesApi.list).toHaveBeenCalledTimes(1);
  expect(placeListsApi.placeIds).toHaveBeenCalledTimes(1);
  expect(placeListsApi.placeIds).toHaveBeenCalledWith('u/trip');
  expect(placesApi.importBatch).not.toHaveBeenCalled();
  expect(placeListsApi.addToTrip).toHaveBeenCalledTimes(1);
  expect(placeListsApi.addToTrip).toHaveBeenCalledWith('u', 'trip', 'p');
});

it('copies only place fields, reuses a new record after a failed membership write and skips title-only activities', async () => {
  jest.mocked(placesApi.importBatch).mockResolvedValue({ data: { created: [place], existing: [], skipped: 0, failed: [] } });
  jest.mocked(placeListsApi.addToTrip).mockRejectedValueOnce(new Error('offline'));
  show([stop, { ...stop, title: 'Pack', id: 'b', location: null, placeId: null, dayIndex: 1 }]);
  const heart = screen.getByRole('button', { name: 'Save Gallery to my trip places' });
  await waitFor(() => expect(heart).toBeEnabled());
  expect(screen.queryByRole('button', { name: /Save Pack/ })).toBeNull();
  fireEvent.click(heart);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not add');
  expect(placesApi.importBatch).toHaveBeenCalledWith([{
    name: 'Gallery', address: 'Main Street', category: 'Attraction', googlePlaceId: 'g1',
  }]);
  fireEvent.click(heart);
  await screen.findByRole('button', { name: 'View Gallery in saved places' });
  expect(placesApi.importBatch).toHaveBeenCalledTimes(1);
  expect(placeListsApi.addToTrip).toHaveBeenCalledTimes(2);
});
