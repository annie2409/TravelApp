import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CalendarAgenda from '@/components/itinerary/CalendarAgenda';
import { itineraryApi } from '@/lib/api';
import { legMinutes } from '@/lib/legMinutes';
import { useTripStore } from '@/lib/stores/tripStore';
import type { ItineraryItem, Trip } from '@/types';

jest.mock('@/components/trip/TripComments', () => () => null);
jest.mock('@/lib/api', () => ({ itineraryApi: { update: jest.fn() } }));
jest.mock('@/lib/maps', () => ({
  googleMapsLoader: { load: jest.fn().mockRejectedValue(new Error('offline')) },
}));

const owner = { id: 'u', name: 'Traveler', email: 't@example.test' };
const trip: Trip = {
  id: 't', name: 'Trip', startDate: '2027-03-11', endDate: '2027-03-12',
  owner, ownerId: owner.id, members: [], inviteCode: 'X', createdAt: '', updatedAt: '',
};
const first: ItineraryItem = {
  id: 'a', title: 'Waterfall', dayIndex: 0, order: 0, tripId: trip.id,
  createdBy: owner, createdById: owner.id, createdAt: '', updatedAt: '',
  startTime: '09:00', endTime: '10:00', category: 'Attraction',
};
const second = { ...first, id: 'b', title: 'Pond', order: 1, startTime: '10:20', endTime: '11:00' };

function showTimeline(items: ItineraryItem[]) {
  useTripStore.getState().setItems(items);
  render(<CalendarAgenda defaultMode="Walking" trip={trip} userId={owner.id}
    onAddItem={jest.fn()} onEditItem={jest.fn()} onDeleteItem={jest.fn()} />);
}

it('uses the trip default between stops and lets the traveler set and reset a single leg', async () => {
  showTimeline([first, second]);
  expect(screen.queryByLabelText(/transport mode for day/i)).not.toBeInTheDocument();
  expect(screen.getByText(/20 min gap/)).toBeVisible();
  const control = screen.getByRole('combobox', { name: 'Transport from Waterfall to Pond' });
  expect(control).toHaveDisplayValue('Trip default (Walking)');
  fireEvent.change(control, { target: { value: 'Cycling' } });
  await waitFor(() => expect(control).toHaveValue('Cycling'));
  expect(itineraryApi.update).toHaveBeenCalledWith('a', { transportMode: 'Cycling' });
  fireEvent.change(control, { target: { value: '' } });
  await waitFor(() => expect(control).toHaveDisplayValue('Trip default (Walking)'));
  expect(itineraryApi.update).toHaveBeenLastCalledWith('a', { transportMode: null });
});

it('never connects days or draws a route across hidden stops', () => {
  showTimeline([first, { ...second, category: 'Food' },
    { ...second, id: 'c', title: 'Temple', order: 2 },
    { ...first, id: 'd', title: 'Market', dayIndex: 1 },
  ]);
  expect(screen.getAllByLabelText(/^Transport from/)).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Filter activities by category'), { target: { value: 'Attraction' } });
  expect(screen.queryByLabelText(/^Transport from/)).not.toBeInTheDocument();
  expect(screen.getByText('Temple')).toBeVisible();
});

it('shows an estimate and directions with the leg override even when Maps is offline', () => {
  const from = { ...first, lat: 35.7, lng: 139.7, transportMode: 'Cycling' };
  const to = { ...second, lat: 35.73, lng: 139.73 };
  showTimeline([from, to]);
  expect(screen.getByText(`· ≈ ${legMinutes(from, to, 'Cycling')} min`)).toBeVisible();
  expect(screen.getByRole('link', { name: /Directions from Waterfall/ }).getAttribute('href'))
    .toContain('travelmode=bicycling');
});
