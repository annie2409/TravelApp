import { fireEvent, render, screen } from '@testing-library/react';
import VotingPanel from '@/components/voting/VotingPanel';
import { placesApi, votingApi } from '@/lib/api';
import { resolvePlaceFromInput, searchPlaceOptions } from '@/lib/placeOptions';
import { useTripStore } from '@/lib/stores/tripStore';
import type { Place } from '@/types';

jest.mock('@/lib/api', () => ({
  tripListId: (user: string, trip: string) => user + '/' + trip,
  placeListsApi: { placeIds: jest.fn().mockResolvedValue({ data: ['private-id'] }) },
  placesApi: { list: jest.fn() },
  votingApi: { create: jest.fn() },
}));
jest.mock('@/lib/placeOptions', () => ({
  searchPlaceOptions: jest.fn(),
  resolvePlaceFromInput: jest.fn(),
}));
jest.mock('@/components/trip/TripComments', () => () => null);

const saved = {
  id: 'private-id', userId: 'u1', name: 'River Cafe', address: 'Quay Street',
  lat: 0, lng: 12, googlePlaceId: 'ChIJ42', hoursOverride: false,
  dedupeKey: 'cafe', createdAt: '', updatedAt: '', _count: { notes: 1 },
  notes: [{ id: 'n1', placeId: 'private-id', userId: 'u1', body: 'Private note', createdAt: '', updatedAt: '' }],
} satisfies Place;
const nameOnly = {
  ...saved, id: 'p2', name: 'Trailhead', address: null, lat: null, lng: null, googlePlaceId: null,
} satisfies Place;

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
  useTripStore.getState().reset();
  jest.mocked(placesApi.list).mockResolvedValue({ data: [saved, nameOnly] });
  jest.mocked(votingApi.create).mockImplementation(async (draft) => ({ data: {
    id: 's1', title: (draft as { title: string }).title, tripId: 't1', userId: 'u1', votes: [], score: 0, createdAt: '',
    user: { id: 'u1', name: 'Sam', email: 'sam@example.com' },
  } }));
  render(<VotingPanel tripId="t1" userId="u1" />);
  click('Suggest Place');
});

it('searches the private library on demand, then shares only the reviewed suggestion', async () => {
  expect(placesApi.list).not.toHaveBeenCalled();
  click('My Places');
  await screen.findByText('Trailhead');
  const search = screen.getByRole('searchbox', { name: 'Search saved places' });
  fireEvent.change(search, { target: { value: 'not here' } });
  expect(screen.getByText('No matching places.')).toBeVisible();
  fireEvent.change(search, { target: { value: ' QUAY ' } });
  expect(screen.queryByText('Trailhead')).toBeNull();
  fireEvent.click(screen.getByText(saved.name));
  expect(screen.getByLabelText('Name')).toHaveValue(saved.name);
  expect(screen.getByLabelText('Location')).toHaveValue(saved.address);
  const why = screen.getByLabelText('Why visit?');
  expect(why).toHaveFocus();
  expect(why).toHaveValue('');
  expect(votingApi.create).not.toHaveBeenCalled();
  fireEvent.change(why, { target: { value: 'Great brunch' } });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lunch by the river' } });
  click('Add Suggestion');
  await screen.findByRole('heading', { name: 'Lunch by the river' });
  expect(votingApi.create).toHaveBeenCalledWith({
    tripId: 't1', title: 'Lunch by the river', location: saved.address,
    lat: 0, lng: 12, placeId: 'ChIJ42', description: 'Great brunch',
  });
  expect(searchPlaceOptions).not.toHaveBeenCalled();
  expect(resolvePlaceFromInput).not.toHaveBeenCalled();
});

it('replaces the previous place without losing the reason or guessing missing coordinates', async () => {
  click('Saved for this trip');
  fireEvent.click(await screen.findByText(saved.name));
  fireEvent.change(screen.getByLabelText('Why visit?'), { target: { value: 'Meet here' } });
  click('My Places');
  fireEvent.click(await screen.findByText('Trailhead'));
  expect(screen.getByLabelText('Name')).toHaveValue('Trailhead');
  expect(screen.getByLabelText('Location')).toHaveValue('Trailhead');
  click('Add Suggestion');
  await screen.findByRole('heading', { name: 'Trailhead' });
  expect(votingApi.create).toHaveBeenCalledWith({
    tripId: 't1', title: 'Trailhead', location: 'Trailhead', description: 'Meet here',
    lat: undefined, lng: undefined, placeId: '',
  });
  expect(resolvePlaceFromInput).not.toHaveBeenCalled();
});

it('clears saved map references after editing the location', async () => {
  jest.mocked(resolvePlaceFromInput).mockResolvedValueOnce(null);
  click('My Places');
  fireEvent.click(await screen.findByText(saved.name));
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'New pier' } });
  click('Add Suggestion');
  await screen.findByRole('heading', { name: saved.name });
  expect(resolvePlaceFromInput).toHaveBeenCalledWith('New pier');
  expect(votingApi.create).toHaveBeenCalledWith(expect.objectContaining({
    location: 'New pier', lat: undefined, lng: undefined, placeId: '',
  }));
});

it('supports retry, an empty library and returning to a manual draft', async () => {
  jest.mocked(placesApi.list).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [] });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Picnic' } });
  click('My Places');
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your saved places.');
  click('Retry');
  await screen.findByText(/No places in My Places yet/);
  click('My Places');
  expect(screen.getByLabelText('Name')).toHaveValue('Picnic');
  click('Cancel');
  click('Suggest Place');
  expect(screen.getByLabelText('Name')).toHaveValue('');
  expect(votingApi.create).not.toHaveBeenCalled();
});
