import { formatMinutes } from '@/lib/dayOverview';import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CalendarAgenda from '@/components/itinerary/CalendarAgenda';
import { itineraryApi } from '@/lib/api';
import { legMinutes } from '@/lib/legMinutes';
import { useTripStore } from '@/lib/stores/tripStore';
import type { ItineraryItem, Trip } from '@/types';

jest.mock('@/components/itinerary/useStopHearts', () => ({ useStopHearts: () => () => null }));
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

it('summarizes complete days in route order, flags partial times, and opens the chosen day', () => {
  const onShowDayMap = jest.fn();
  const pond = { ...second, lat: 35.72, lng: 139.71, category: 'Food' };
  const waterfall = { ...first, lat: 35.70, lng: 139.70 };
  useTripStore.getState().setItems([pond, waterfall,
    { ...first, id: 'c', title: 'Market', order: 2, startTime: null, endTime: null },
    { ...second, id: 'd', title: 'Museum', dayIndex: 1 },
  ]);
  render(<CalendarAgenda trip={{ ...trip, destination: 'Tokyo, Japan', description: 'Spring break' }}
    defaultMode="Walking" onShowDayMap={onShowDayMap} userId={owner.id}
    onAddItem={jest.fn()} onEditItem={jest.fn()} onDeleteItem={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'All days (4)' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('· 1h stay')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Filter activities by category'), { target: { value: 'Food' } });
  fireEvent.click(screen.getByRole('button', { name: 'Overview' }));
  expect(screen.getByRole('heading', { name: 'Tokyo, Japan' })).toBeVisible();
  expect(screen.getByText('Spring break')).toBeVisible();
  expect(screen.getByText(/Mar 11.*12.*2027.*2 days/)).toBeVisible();
  expect(screen.getByText('4 stops')).toBeVisible();
  expect(screen.getByText('2h 20m · 1 missing')).toBeVisible();
  const route = screen.getByRole('button', { name: /Day 1.*Waterfall.*Pond.*Market/ });
  expect(route).toHaveTextContent('Stay 1h 40m · 1 missing');
  expect(route).toHaveTextContent(`Travel ≈ ${formatMinutes(legMinutes(waterfall, pond, 'Walking')!)} · 1 missing`);
  fireEvent.click(screen.getByRole('button', { name: 'Show day 1 on map' }));
  expect(onShowDayMap).toHaveBeenCalledWith(0);
  fireEvent.click(route);
  expect(screen.getByRole('button', { name: 'Day 1 (3)' })).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Waterfall' })).toBeVisible();
  expect(screen.queryByText('Museum')).not.toBeInTheDocument();
});

it('provides overview for a single undated stop without presenting missing times as zero', () => {
  useTripStore.getState().setItems([{ ...first, endTime: null }]);
  render(<CalendarAgenda trip={{ ...trip, startDate: null, endDate: null }} userId={owner.id}
    onAddItem={jest.fn()} onEditItem={jest.fn()} onDeleteItem={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Overview' }));
  expect(screen.getByText('Dates not set')).toBeVisible();
  expect(screen.getByRole('button', { name: /Day 1.*Waterfall/ })).toHaveTextContent('Stay TBD');
  expect(screen.queryByText('0 min')).not.toBeInTheDocument();
});

it('sets an exact flight without coordinates and can return to schedule gaps', async () => {
  showTimeline([first, second]);
  fireEvent.click(screen.getByRole('button', { name: /Travel time from Waterfall/ }));
  fireEvent.change(screen.getByLabelText('Transport'), { target: { value: 'Flight' } });
  fireEvent.change(screen.getByLabelText('Travel time (minutes)'), { target: { value: '180' } });
  fireEvent.click(screen.getByText('Save travel time'));
  expect(await screen.findByText('· 180 min')).toBeVisible();
  expect(itineraryApi.update).toHaveBeenLastCalledWith('a', { travelKind: 'Flight', travelMinutes: 180, travelToId: 'b' });
  expect(screen.getByText('160 min short')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Travel time from Waterfall/ }));
  fireEvent.click(screen.getByText('Use estimate'));
  expect(await screen.findByText('· 20 min gap')).toBeVisible();
});
