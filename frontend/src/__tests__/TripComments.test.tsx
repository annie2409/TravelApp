import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TripCommentUnread from '@/components/trip/TripCommentUnread';
import TripComments from '@/components/trip/TripComments';
import { supabaseCommentsApi } from '@/lib/supabaseApi';

jest.mock('@/lib/supabase', () => ({ usesSupabase: () => true }));
jest.mock('@/lib/supabaseApi', () => ({ supabaseCommentsApi: { list: jest.fn(), create: jest.fn(), unread: jest.fn(), markRead: jest.fn() } }));

const list = jest.mocked(supabaseCommentsApi.list);
const create = jest.mocked(supabaseCommentsApi.create);
beforeEach(() => jest.mocked(supabaseCommentsApi.markRead).mockResolvedValue({ data: null }));

it.each(['activity', 'suggestion'] as const)('posts to the selected %s and refreshes for other members’ comments', async kind => {
  const otherComment = { id: '1', content: 'Meet at noon', createdAt: '', user: { id: 'other', name: 'Alex' } };
  list.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [otherComment] })
    .mockResolvedValueOnce({ data: [otherComment, { ...otherComment, id: '2', content: 'Sounds good' }] });
  create.mockResolvedValueOnce({ data: null });
  render(<TripComments tripId="trip" targetId="card" kind={kind} />);
  fireEvent.click(screen.getByRole('button', { name: 'Comments' }));
  expect(await screen.findByText('No comments yet.')).toBeVisible();
  fireEvent(window, new CustomEvent('trip-comments-changed', { detail: 'trip' }));
  expect(await screen.findByText('Meet at noon')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Write a comment' }), { target: { value: ' Sounds good ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
  expect(await screen.findByText('Sounds good')).toBeVisible();
  expect(create).toHaveBeenCalledWith('trip', kind, 'card', 'Sounds good');
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue(''));
});

it('shows separate unread badges and clears only the thread that was opened', async () => {
  const unread = jest.mocked(supabaseCommentsApi.unread);
  const suggestionCount = { kind: 'suggestion' as const, targetId: 'card', count: 2 };
  unread.mockResolvedValueOnce({ data: [{ kind: 'activity', targetId: 'card', count: 1 }, suggestionCount] })
    .mockResolvedValueOnce({ data: [suggestionCount] });
  list.mockResolvedValueOnce({ data: [{ id: 'latest', createdAt: '', content: 'An update from Alex', user: null }] });
  render(<TripCommentUnread tripId="trip">
    <TripComments tripId="trip" targetId="card" kind="activity" />
    <TripComments tripId="trip" targetId="card" kind="suggestion" />
  </TripCommentUnread>);
  await screen.findByLabelText('1 unread comment');
  expect(screen.getByLabelText('2 unread comments')).toBeVisible();
  fireEvent.click(screen.getAllByRole('button', { name: /Comments/ })[0]);
  expect(await screen.findByText('An update from Alex')).toBeVisible();
  await waitFor(() => expect(screen.queryByLabelText('1 unread comment')).not.toBeInTheDocument());
  expect(supabaseCommentsApi.markRead).toHaveBeenCalledWith('latest');
  expect(screen.getByLabelText('2 unread comments')).toBeVisible();
});
