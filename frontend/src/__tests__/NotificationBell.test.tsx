import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import NotificationBell from '@/components/ui/NotificationBell';
import { notificationsApi } from '@/lib/api';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
const mockChannel = { on: jest.fn().mockReturnThis(), subscribe: jest.fn().mockReturnThis() };
const mockSupabase = { channel: jest.fn(() => mockChannel), removeChannel: jest.fn() };
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockSupabase }));
jest.mock('@/lib/stores/authStore', () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { id: 'reader' } }) }));
jest.mock('@/lib/api', () => ({ notificationsApi: { list: jest.fn(), read: jest.fn(), readAll: jest.fn() } }));

it('preserves unread updates on opening and marks all read only on request', async () => {
  jest.mocked(notificationsApi.list).mockResolvedValue({
    data: [{
      id: '1', tripId: 'trip', userId: 'reader', type: 'NEW_MESSAGE',
      message: 'Alex sent a message', read: false, createdAt: new Date().toISOString(),
    }],
  });
  jest.mocked(notificationsApi.readAll).mockResolvedValue({ data: null });
  const { unmount } = render(<NotificationBell />);
  expect(mockSupabase.channel).toHaveBeenCalledWith('user:reader', { config: { private: true } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toHaveTextContent('1'));
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(await screen.findByText('Alex sent a message')).toBeVisible();
  expect(notificationsApi.readAll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull());
  expect(notificationsApi.readAll).toHaveBeenCalledTimes(1);
  unmount();
  expect(mockSupabase.removeChannel).toHaveBeenCalledWith(mockChannel);
});
