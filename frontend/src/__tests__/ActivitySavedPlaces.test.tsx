import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddItemModal from '@/components/itinerary/AddItemModal';
import { itineraryApi, placeListsApi, placesApi } from '@/lib/api';
import { resolvePlaceFromInput } from '@/lib/placeOptions';

jest.mock('@/lib/api', () => ({
  tripListId: (userId: string, tripId: string) => userId + '/' + tripId,
  placeListsApi: { placeIds: jest.fn(), addToTrip: jest.fn() },
  placesApi: { list: jest.fn() },
  itineraryApi: { create: jest.fn() },
}));
jest.mock('@/lib/placeOptions', () => ({ resolvePlaceFromInput: jest.fn() }));

const cafe = {
  id: 'cafe', name: 'Kumo Coffee', address: 'Ginza, Tokyo', lat: 35.67, lng: 139.76,
  googlePlaceId: 'google-id', category: 'Café', userId: 'me', hoursOverride: false,
  dedupeKey: 'private-key', createdAt: '', updatedAt: '', _count: { notes: 1 },
  notes: [{ id: 'note', placeId: 'cafe', userId: 'me', body: 'Private plans', createdAt: '', updatedAt: '' }],
};

function open() {
  const onClose = jest.fn();
  render(<AddItemModal userId="me" tripId="tokyo" dayIndex={1} defaultOrder={3}
    prefilledDate="2026-04-02" prefilledStartTime="10:30" prefilledEndTime="11:30" onClose={onClose} />);
  return onClose;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(placesApi.list).mockResolvedValue({ data: [
    cafe,
    { ...cafe, id: 'hotel', name: 'Bay Hotel', address: null, category: 'Hotel', googlePlaceId: null, lat: null, lng: null },
  ] });
  jest.mocked(placeListsApi.placeIds).mockResolvedValue({ data: ['cafe'] });
  jest.mocked(resolvePlaceFromInput).mockResolvedValue(null);
  jest.mocked(itineraryApi.create).mockResolvedValue({
    data: { id: 'new', title: 'Brunch', createdAt: '', updatedAt: '', tripId: 'tokyo',
      dayIndex: 1, order: 3, createdById: 'me', createdBy: { id: 'me', name: 'Me', email: 'me@example.test' } },
  });
});

it('copies only activity details from the shortlist and waits for confirmation', async () => {
  const close = open();
  expect(placesApi.list).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Set budget' }));
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '25' } });
  fireEvent.change(screen.getByPlaceholderText(/Any notes/), { target: { value: 'Meet outside' } });
  const saved = screen.getByRole('button', { name: 'Saved for this trip' });
  fireEvent.click(saved);
  const result = await screen.findByRole('button', { name: /Kumo Coffee/ });
  expect(placeListsApi.placeIds).toHaveBeenCalledWith('me/tokyo');
  expect(screen.queryByText('Bay Hotel')).toBeNull();
  fireEvent.click(result);
  expect(saved).toHaveFocus();
  expect(screen.getByLabelText('Activity Name')).toHaveValue('Kumo Coffee');
  expect(screen.getByRole('combobox', { name: 'Location' })).toHaveValue('Ginza, Tokyo');
  expect(itineraryApi.create).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  const payload = jest.mocked(itineraryApi.create).mock.calls[0][0];
  expect(payload).toMatchObject({
    title: 'Kumo Coffee', location: 'Ginza, Tokyo', category: 'Food', placeId: 'google-id',
    lat: 35.67, lng: 139.76, timeZone: 'Asia/Tokyo', dayIndex: 1, order: 3, date: '2026-04-02',
    startTime: '10:30', endTime: '11:30', notes: 'Meet outside', budget: 25,
  });
  expect(JSON.stringify(payload)).not.toMatch(/Private plans|private-key|userId|tags/);
});

it('can switch to the library, filter by category and replace a previous pin without importing', async () => {
  open();
  fireEvent.click(screen.getByText('Saved for this trip'));
  fireEvent.click(await screen.findByText('Kumo Coffee'));
  fireEvent.click(screen.getByText('My Places'));
  const input = await screen.findByRole('searchbox');
  fireEvent.change(input, { target: { value: ' Stays ' } });
  expect(screen.queryByText('Kumo Coffee')).toBeNull();
  fireEvent.click(screen.getByText('Bay Hotel'));
  expect(screen.getByLabelText('Activity Name')).toHaveValue('Bay Hotel');
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(itineraryApi.create).toHaveBeenCalledWith(expect.objectContaining({
    location: 'Bay Hotel', category: 'Hotel', lat: undefined, lng: undefined, placeId: '',
  })));
  expect(placeListsApi.addToTrip).not.toHaveBeenCalled();
});

it('allows retry, empty lists, switching and dismissal without losing a custom title', async () => {
  jest.mocked(placesApi.list).mockRejectedValueOnce(new Error('network'));
  jest.mocked(placeListsApi.placeIds).mockResolvedValue({ data: [] });
  const close = open();
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Brunch' } });
  fireEvent.click(screen.getByText('Saved for this trip'));
  fireEvent.click(await screen.findByText('Retry'));
  await screen.findByText('No places saved for this trip yet.');
  fireEvent.click(screen.getByText('My Places'));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Shibuya' } });
  expect(screen.getByText('No matching places.')).toBeVisible();
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('My Places'));
  fireEvent.click(await screen.findByText('Kumo Coffee'));
  expect(screen.getByLabelText('Activity Name')).toHaveValue('Brunch');
  fireEvent.click(screen.getByText('Cancel'));
  expect(itineraryApi.create).not.toHaveBeenCalled();
});
