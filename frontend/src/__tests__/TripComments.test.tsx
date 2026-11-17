import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TripComments from '@/components/trip/TripComments';
import { supabaseCommentsApi } from '@/lib/supabaseApi';

jest.mock('@/lib/supabase', () => ({ usesSupabase: () => true }));
jest.mock('@/lib/supabaseApi', () => ({ supabaseCommentsApi: { list: jest.fn(), create: jest.fn() } }));

const list = jest.mocked(supabaseCommentsApi.list);
const create = jest.mocked(supabaseCommentsApi.create);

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
