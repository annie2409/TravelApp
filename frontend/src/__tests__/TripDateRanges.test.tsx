import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditTripDatesModal from '@/components/ui/EditTripDatesModal';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import { itineraryApi, tripsApi } from '@/lib/api';
import { tripDateRange, activityDateError, dateDayIndex } from '@/lib/tripDates';
import type { ItineraryItem, Trip } from '@/types';

jest.mock('@/lib/api', () => ({
  tripsApi: { update: jest.fn() },
  itineraryApi: { create: jest.fn(), update: jest.fn() },
  getApiErrorMessage: (err: Error, fallback: string) => err?.message || fallback,
}));
const trip = { id: 'trip', name: 'Holiday', startDate: '2026-12-10', endDate: '2026-12-12', members: [] } as unknown as Trip;
const activity = { id: 'activity', title: 'Museum', tripId: 'trip', dayIndex: 2, order: 0, date: '2026-12-12' } as ItineraryItem;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(tripsApi.update).mockResolvedValue({ data: trip });
  jest.mocked(itineraryApi.create).mockResolvedValue({ data: activity });
  jest.mocked(itineraryApi.update).mockResolvedValue({ data: activity });
});

it('moves the trip while keeping its duration and blocks shortening that strands an activity', async () => {
  const onSaved = jest.fn();
  render(<EditTripDatesModal trip={trip} items={[activity]} onClose={jest.fn()} onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2027-01-20' } });
  expect(screen.getByLabelText('End date')).toHaveValue('2027-01-22');
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2027-01-21' } });
  expect(screen.getByRole('alert')).toHaveTextContent('outside the new trip');
  expect(screen.getByRole('button', { name: 'Save dates' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2027-01-23' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save dates' }));
  await waitFor(() => expect(tripsApi.update).toHaveBeenCalledWith('trip', { startDate: '2027-01-20', endDate: '2027-01-23' }));
  expect(onSaved).toHaveBeenCalled();
});

it('bounds Add Activity and assigns the selected calendar day instead of the opening day', async () => {
  render(<AddItemModal tripId="trip" trip={trip} dayIndex={0} defaultOrder={0} onClose={jest.fn()} />);
  const date = screen.getByLabelText('Date');
  expect(date).toHaveAttribute('min', '2026-12-10');
  expect(date).toHaveAttribute('max', '2026-12-12');
  expect(date).toHaveValue('2026-12-10');
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Museum' } });
  fireEvent.change(date, { target: { value: '2026-12-13' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Add Activity' }).closest('form')!);
  expect(screen.getByRole('alert')).toHaveTextContent('within the trip dates');
  expect(itineraryApi.create).not.toHaveBeenCalled();
  fireEvent.change(date, { target: { value: '2026-12-12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(itineraryApi.create).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-12', dayIndex: 2 })));
});

it('bounds Edit Activity and updates dayIndex and date together', async () => {
  render(<EditItemModal item={activity} trip={trip} onClose={jest.fn()} />);
  const date = screen.getByLabelText('Date');
  expect(date).toHaveAttribute('min', '2026-12-10');
  expect(date).toHaveAttribute('max', '2026-12-12');
  fireEvent.change(date, { target: { value: '2026-12-09' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Save Changes' }).closest('form')!);
  expect(itineraryApi.update).not.toHaveBeenCalled();
  fireEvent.change(date, { target: { value: '2026-12-10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledWith('activity', expect.objectContaining({ date: '2026-12-10', dayIndex: 0 })));
});

it('uses calendar days across DST and allows the first/last date including a one-day trip', () => {
  expect(dateDayIndex('2027-04-03','2027-04-05')).toBe(2);
  const single = { startDate: '2027-01-01', endDate: '2027-01-01' };
  expect(tripDateRange(single)?.days).toBe(1);
  expect(activityDateError(single, '2027-01-01')).toBe('');
  expect(activityDateError(single, '2027-01-02')).not.toBe('');
  expect(activityDateError(trip, '')).not.toBe('');
});
