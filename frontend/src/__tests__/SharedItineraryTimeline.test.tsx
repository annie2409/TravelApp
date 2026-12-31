import { fireEvent, render, screen } from '@testing-library/react';
import SharedItineraryTimeline from '@/components/trip/SharedItineraryTimeline';
import type { SharedTripItem } from '@/types';

const items: SharedTripItem[] = [
  { tripId: 'trip', id: 'a', title: 'Airport', dayIndex: 0, order: 0, category: 'Attraction',
    startTime: '08:00', endTime: '09:15', travelKind: 'Flight', travelMinutes: 130, travelToId: 'b' },
  { tripId: 'trip', id: 'b', title: 'Lunch', dayIndex: 0, order: 1, category: 'Food',
    lat: 0, lng: 0, transportMode: 'Walking', travelKind: 'Ferry', travelToId: 'a', travelMinutes: 50 },
  { tripId: 'trip', id: 'c', title: 'Shore', dayIndex: 0, order: 2, category: 'Attraction',
    lat: 0, lng: 0.01, startTime: '23:30', endTime: '00:15' },
  { tripId: 'trip', id: 'd', title: 'Museum', dayIndex: 1, order: 0, category: 'Attraction' },
];

it('shows read-only stays and only transfers between neighboring stops on the same day', () => {
  render(<SharedItineraryTimeline items={[...items].reverse()} />);
  expect(screen.getByText(/Stay 1h 15m/)).toBeVisible();
  expect(screen.getByText(/Stay 45 min/)).toBeVisible();
  expect(screen.getByText('Flight')).toBeVisible();
  expect(screen.getByText(/130 min/)).toBeVisible();
  expect(screen.getByText('Walking')).toBeVisible();
  expect(screen.getByText(/≈ 14 min/)).toBeVisible();
  expect(screen.queryByText('Ferry')).toBeNull();
  expect(screen.queryByText('Driving')).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Attraction' }));
  expect(screen.getByText('Airport')).toBeVisible();
  expect(screen.getByText('Shore')).toBeVisible();
  expect(screen.queryByText(/Flight|Walking|Driving|Lunch/)).toBeNull();
});

it('preserves a zero-minute transfer in a preview', () => {
  render(<SharedItineraryTimeline items={[{ ...items[0], travelKind: 'Custom', travelMinutes: 0 }, items[1]]} />);
  expect(screen.getByText('Custom')).toBeVisible();
  expect(screen.getByText('· 0 min')).toBeVisible();
});
