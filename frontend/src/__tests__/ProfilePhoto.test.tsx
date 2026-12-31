import { fireEvent, render, screen } from '@testing-library/react';
import Avatar from '@/components/ui/Avatar';
import ProfileModal from '@/components/ui/ProfileModal';
import { getSupabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/stores/authStore';
import { clampCrop } from '@/lib/profilePhoto';

jest.mock('@/lib/supabase', () => ({ getSupabase: jest.fn() }));

const user = {
  id: 'traveler', name: 'Maya Lee', email: 'maya@example.test', avatar: 'https://example.test/maya.jpg',
};
const rpc = jest.fn();

beforeEach(() => {
  useAuthStore.setState({ user, isLoading: false });
  (getSupabase as jest.Mock).mockReturnValue({ rpc });
  rpc.mockReset();
});

it.each([
  ['image/svg+xml', 15, 'Choose a JPG, PNG or WebP image.'],
  ['image/png', 10 * 1024 * 1024 + 1, 'Choose a photo under 10 MB.'],
])('preserves the existing picture on an invalid %s selection', async (type, size, message) => {
  render(<ProfileModal onClose={jest.fn()} />);
  const picker = screen.getByLabelText('Profile photo');
  fireEvent.change(picker, { target: { files: [{ type, size }] } });
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByAltText(user.name)).toHaveAttribute('src', user.avatar);
  expect(rpc).not.toHaveBeenCalled();
});

it('keeps a failed removal reversible and hides database errors', async () => {
  rpc.mockResolvedValueOnce({ data: [user], error: null })
    .mockReturnValueOnce({ single: async () => ({ data: null, error: { message: 'private details' } }) });
  render(<ProfileModal onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  expect(screen.getByText('ML')).toBeVisible();
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  const error = await screen.findByRole('alert');
  expect(error).toHaveTextContent('Could not save your profile photo');
  expect(error).not.toHaveTextContent('private details');
  expect(rpc).toHaveBeenCalledWith('save_profile_photo', { profile_name: user.name, photo_base64: null });
  expect(useAuthStore.getState().user?.avatar).toBe(user.avatar);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByAltText(user.name)).toHaveAttribute('src', user.avatar);
});

it('does not overwrite a photo from another device when only editing the name', async () => {
  const updated = { ...user, name: 'Maya', avatar: 'photo:other' };
  const query = {
    update: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(), single: async () => ({ data: updated, error: null }),
  };
  (getSupabase as jest.Mock).mockReturnValue({ rpc, from: () => query });
  rpc.mockResolvedValueOnce({ data: [updated], error: null }).mockResolvedValue({ data: null });
  render(<ProfileModal onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Maya' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  expect(await screen.findByRole('status')).toHaveTextContent('successfully');
  expect(query.update).toHaveBeenCalledWith({ name: 'Maya' });
  expect(useAuthStore.getState().user?.avatar).toBe('photo:other');
});

it('falls back to initials and loads a replacement without reusing the broken image', async () => {
  const { rerender } = render(<Avatar name={user.name} avatar={user.avatar} />);
  fireEvent.error(screen.getByAltText(user.name));
  expect(screen.getByText('ML')).toBeVisible();
  rpc.mockResolvedValueOnce({ data: 'jpeg', error: null });
  rerender(<Avatar name={user.name} avatar="photo:replacement" />);
  expect(await screen.findByAltText(user.name)).toHaveAttribute('src', 'data:image/jpeg;base64,jpeg');
  expect(rpc).toHaveBeenCalledWith('read_profile_photo', { photo_id: 'replacement' });
});

it('keeps a landscape crop inside the original when zooming back out', () => {
  const image = new Image();
  Object.defineProperties(image, { naturalWidth: { value: 1200 }, naturalHeight: { value: 600 } });
  const crop = clampCrop({ image, zoom: 1, x: 2, y: -1 });
  expect(crop.x).toBeCloseTo(0.5);
  expect(crop.y).toBeCloseTo(0);
});
