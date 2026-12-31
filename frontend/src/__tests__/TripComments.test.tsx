import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TripCommentCounts from '@/components/trip/TripCommentCounts';
import TripComments from '@/components/trip/TripComments';
import { supabaseCommentsApi } from '@/lib/supabaseApi';

jest.mock('@/lib/supabaseApi', () => ({ supabaseCommentsApi: { list: jest.fn(), create: jest.fn(), counts: jest.fn(), markRead: jest.fn() } }));

const counts = jest.mocked(supabaseCommentsApi.counts);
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

it('shows per-activity totals without loading or marking collapsed threads as read', async () => {
  counts.mockResolvedValueOnce({ data: [
    { kind: 'activity', targetId: 'museum', total: 1, unread: 0 },
    { kind: 'activity', targetId: 'cafe', total: 124, unread: 0 },
  ] }).mockResolvedValueOnce({ data: [
    { kind: 'activity', targetId: 'museum', total: 2, unread: 1 },
    { kind: 'activity', targetId: 'cafe', total: 124, unread: 0 },
  ] });
  render(<TripCommentCounts tripId="trip">
    {['park', 'museum', 'cafe'].map(id => <TripComments key={id} tripId="trip" targetId={id} kind="activity" />)}
  </TripCommentCounts>);
  expect(screen.queryByText('No comments')).not.toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'No comments', expanded: false })).toBeVisible();
  expect(screen.getByRole('button', { name: '1 comment', expanded: false })).toBeVisible();
  expect(screen.getByRole('button', { name: '124 comments', expanded: false })).toBeVisible();
  expect(counts).toHaveBeenCalledTimes(1);
  fireEvent(window, new CustomEvent('trip-comments-changed', { detail: 'trip' }));
  expect(await screen.findByRole('button', { name: /^2 comments/, expanded: false })).toBeVisible();
  expect(screen.getByText('1 unread')).toBeVisible();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(list).not.toHaveBeenCalled();
  expect(supabaseCommentsApi.markRead).not.toHaveBeenCalled();
});

it('lets a traveler post the first comment and see the new count after closing', async () => {
  counts.mockResolvedValueOnce({ data: [] }).mockResolvedValue({
    data: [{ kind: 'activity', targetId: 'card', total: 1, unread: 0 }],
  });
  list.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({
    data: [{ id: 'mine', content: 'Meet at noon', createdAt: '', user: null }],
  });
  create.mockResolvedValueOnce({ data: null });
  render(<TripCommentCounts tripId="trip">
    <TripComments tripId="trip" targetId="card" kind="activity" />
  </TripCommentCounts>);
  fireEvent.click(await screen.findByRole('button', { name: 'No comments' }));
  expect(await screen.findByText('No comments yet.')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Meet at noon' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
  expect(await screen.findByText('Meet at noon')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Hide comments (1)', expanded: true }));
  expect(screen.getByRole('button', { name: '1 comment', expanded: false })).toBeVisible();
  expect(screen.queryByText('Meet at noon')).not.toBeInTheDocument();
});

it('keeps the total after reading and clears only the badge on the opened thread', async () => {
  const suggestion = { kind: 'suggestion' as const, targetId: 'card', total: 5, unread: 2 };
  const activity = { kind: 'activity' as const, targetId: 'card', total: 3, unread: 1 };
  counts.mockResolvedValueOnce({ data: [activity, suggestion] })
    .mockResolvedValueOnce({ data: [{ ...activity, unread: 0 }, suggestion] });
  list.mockResolvedValueOnce({ data: [{ id: 'latest', createdAt: '', content: 'An update from Alex', user: null }] });
  render(<TripCommentCounts tripId="trip">
    <TripComments tripId="trip" targetId="card" kind="activity" />
    <TripComments tripId="trip" targetId="card" kind="suggestion" />
  </TripCommentCounts>);
  await screen.findByLabelText('1 unread comment');
  expect(screen.getByLabelText('2 unread comments')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /^3 comments/ }));
  expect(await screen.findByText('An update from Alex')).toBeVisible();
  await waitFor(() => expect(screen.queryByLabelText('1 unread comment')).not.toBeInTheDocument());
  expect(supabaseCommentsApi.markRead).toHaveBeenCalledWith('latest');
  fireEvent.click(screen.getByRole('button', { name: 'Hide comments (3)' }));
  expect(screen.getByRole('button', { name: '3 comments', expanded: false })).toBeVisible();
  expect(screen.getByLabelText('2 unread comments')).toBeVisible();
});
