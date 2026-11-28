import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosHeaders } from 'axios';
import NotificationBell from '@/components/ui/NotificationBell';
import { notificationsApi } from '@/lib/api';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/supabase', () => ({ usesSupabase: () => false }));
jest.mock('@/lib/stores/authStore', () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { id: 'reader' } }) }));
jest.mock('@/lib/api', () => ({ notificationsApi: { list: jest.fn(), read: jest.fn(), readAll: jest.fn() } }));

it('preserves unread updates on opening and marks all read only on request', async () => {
  const response = { status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } };
  jest.mocked(notificationsApi.list).mockResolvedValue({
    ...response,
    data: [{
      id: '1', tripId: 'trip', userId: 'reader', type: 'NEW_MESSAGE',
      message: 'Alex sent a message', read: false, createdAt: new Date().toISOString(),
    }],
  });
  jest.mocked(notificationsApi.readAll).mockResolvedValue({ ...response, data: null });
  render(<NotificationBell />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toHaveTextContent('1'));
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(await screen.findByText('Alex sent a message')).toBeVisible();
  expect(notificationsApi.readAll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull());
  expect(notificationsApi.readAll).toHaveBeenCalledTimes(1);
});
