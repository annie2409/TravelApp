import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import AddPlaceModal from '@/components/places/AddPlaceModal';
import PlaceSearch from '@/components/map/PlaceSearch';
import CreateTripModal from '@/components/ui/CreateTripModal';
import { searchPlaceOptions, type PlaceOption } from '@/lib/placeOptions';
import { tripsApi, placesApi } from '@/lib/api';

jest.mock('@/lib/placeOptions', () => ({ searchPlaceOptions: jest.fn() }));
jest.mock('@/lib/api', () => ({
  tripsApi: { create: jest.fn() },
  placesApi: { create: jest.fn() },
  getApiErrorMessage: () => 'Failed',
}));
const search = jest.mocked(searchPlaceOptions);
const place = {
  placeId: '',
  name: 'Da Nang',
  address: 'Da Nang, Vietnam',
  lat: 16.0685,
  lng: 108.224,
};
const option: PlaceOption = {
  id: 'danang',
  label: place.address,
  source: 'osm',
  resolve: async () => place,
};
beforeEach(() => {
  search.mockReset();
  search.mockResolvedValue([option]);
});

it('lets New Trip choose a destination with the keyboard and saves its address', async () => {
  jest.mocked(tripsApi.create).mockResolvedValue({ data: { id: 'trip' } });
  render(<CreateTripModal onClose={jest.fn()} onCreate={jest.fn()} />);
  fireEvent.change(screen.getByPlaceholderText('e.g. Paris Summer 2025'), {
    target: { value: 'Da Nang 2027' },
  });
  const input = screen.getByRole('combobox', { name: 'Destination' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Da Nang' } });
  expect(
    await screen.findByRole('option', { name: place.address }),
  ).toBeVisible();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(input).toHaveValue(place.address));
  expect(screen.queryByRole('listbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create Trip' }));
  await waitFor(() =>
    expect(tripsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ destination: place.address }),
    ),
  );
});

it('passes selected coordinates to an activity or address form', async () => {
  const onSelect = jest.fn();
  const onChange = jest.fn();
  render(
    <PlaceSearch value="Da Nang" onChange={onChange} onSelect={onSelect} />,
  );
  fireEvent.focus(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('button', { name: place.address }));
  await waitFor(() => expect(onSelect).toHaveBeenCalledWith(place));
  expect(onChange).toHaveBeenCalledWith(place.address);
});

it('ignores a previous query response after the user types a new location', async () => {
  let finishOld!: (value: PlaceOption[]) => void;
  search.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishOld = resolve;
      }),
  );
  const onChange = jest.fn();
  const view = render(<PlaceSearch value="Da Nang" onChange={onChange} />);
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  await waitFor(() => expect(search).toHaveBeenCalledTimes(1));
  fireEvent.change(input, { target: { value: 'Hanoi' } });
  view.rerender(<PlaceSearch value="Hanoi" onChange={onChange} />);
  search.mockResolvedValue([]);
  await act(async () => finishOld([option]));
  expect(screen.queryByText(place.address)).toBeNull();
  await screen.findByText(
    'No matching locations. Try adding a city or country.',
  );
});

it('preserves manual entry and shows an error when lookup fails', async () => {
  search.mockRejectedValue(new Error('offline'));
  const onChange = jest.fn();
  render(<PlaceSearch value="Da Nang" onChange={onChange} />);
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  expect(await screen.findByRole('status')).toHaveTextContent(
    /temporarily unavailable/,
  );
  fireEvent.change(input, { target: { value: 'My meeting point' } });
  expect(onChange).toHaveBeenCalledWith('My meeting point');
});

it('saves selected address coordinates and clears auto-filled coordinates on a manual edit', async () => {
  jest.mocked(placesApi.create).mockResolvedValue({ data: { id: 'saved' } });
  render(<AddPlaceModal onClose={jest.fn()} onCreated={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Manual', exact: true }));
  const input = screen.getByRole('combobox', { name: 'Address' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Da Nang' } });
  fireEvent.click(await screen.findByRole('button', { name: place.address }));
  await waitFor(() =>
    expect(screen.getByPlaceholderText('48.8566')).toHaveValue(place.lat),
  );
  fireEvent.change(input, { target: { value: 'A different address' } });
  expect(screen.getByPlaceholderText('48.8566')).toHaveValue(null);
  fireEvent.click(await screen.findByRole('button', { name: place.address }));
  await waitFor(() =>
    expect(screen.getByPlaceholderText('48.8566')).toHaveValue(place.lat),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Add Place', exact: true }),
  );
  await waitFor(() =>
    expect(placesApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        address: place.address,
        lat: place.lat,
        lng: place.lng,
      }),
    ),
  );
});
