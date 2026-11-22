import { act, render, screen } from '@testing-library/react';
import TripActivityBadge from '@/components/trip/TripActivityBadge';
import { useTripStore } from '@/lib/stores/tripStore';
import type { Notification } from '@/types';

it('counts every unread event for its trip and updates as notifications are read', () => {
  const types: Notification['type'][] = ['NEW_MESSAGE', 'ACTIVITY_ADDED', 'SUGGESTION_CHANGED', 'ACTIVITY_COMMENT'];
  const notifications = types.map((type, index) => ({
    id: String(index), userId: 'reader', tripId: 'trip', type,
    message: 'Alex made a change', read: false, createdAt: '2026-11-22T00:00:00Z',
  }));
  useTripStore.getState().setNotifications([
    ...notifications,
    { ...notifications[0], id: 'other', tripId: 'other' },
    { ...notifications[0], id: 'read', read: true },
  ]);
  render(<TripActivityBadge tripId="trip" />);
  expect(screen.getByLabelText('4 unread trip updates')).toHaveTextContent('4');
  act(() => useTripStore.getState().markRead('0'));
  expect(screen.getByLabelText('3 unread trip updates')).toHaveTextContent('3');
  act(() => useTripStore.getState().markAllRead());
  expect(screen.queryByLabelText(/unread trip updates/)).toBeNull();
});
