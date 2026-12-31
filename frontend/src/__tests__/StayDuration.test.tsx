import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import { itineraryApi } from '@/lib/api';
import type { ItineraryItem } from '@/types';

jest.mock('@/lib/api', () => ({ itineraryApi: { create: jest.fn(), update: jest.fn() } }));

const item: ItineraryItem = {
  id: 'stop', tripId: 'trip', createdById: 'planner', title: 'Night market',
  dayIndex: 0, order: 0, startTime: '23:30', endTime: '00:00',
  createdAt: '2027-01-01', updatedAt: '2027-01-01',
  createdBy: { id: 'planner', email: 'planner@example.test', name: 'Planner' },
};
const duration = () => screen.getByLabelText('Stay duration (minutes)');
const change = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(itineraryApi.create).mockResolvedValue({ data: item });
  jest.mocked(itineraryApi.update).mockResolvedValue({ data: item });
});

it('adds a short stay, shifts it with Start, and saves a custom end across midnight', async () => {
  const onClose = jest.fn();
  render(<AddItemModal tripId="trip" dayIndex={0} defaultOrder={0} onClose={onClose} />);
  change(screen.getByLabelText('Activity Name'), item.title);
  const start = screen.getByLabelText('Start');
  const end = screen.getByLabelText('End');
  change(start, '11:25');
  expect(duration()).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: '15 min' }));
  expect(end).toHaveValue('11:40');
  change(start, '23:45');
  expect(end).toHaveValue('00:00');
  expect(screen.getByText(/the next day/)).toBeVisible();
  change(duration(), '95');
  expect(end).toHaveValue('01:20');
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(itineraryApi.create).toHaveBeenCalledWith(expect.objectContaining({
    startTime: '23:45', endTime: '01:20',
  }));
  expect(jest.mocked(itineraryApi.create).mock.calls[0][0]).not.toHaveProperty('duration');
});

it('derives overnight minutes on edit and gives a manually entered end priority', async () => {
  const onClose = jest.fn();
  render(<EditItemModal item={item} onClose={onClose} />);
  expect(duration()).toHaveValue('30');
  fireEvent.click(screen.getByRole('button', { name: '2h' }));
  const end = screen.getByLabelText('End');
  expect(end).toHaveValue('01:30');
  change(end, '00:20');
  expect(duration()).toHaveValue('50');
  change(screen.getByLabelText('Start'), '23:15');
  expect(end).toHaveValue('00:20');
  expect(duration()).toHaveValue('65');
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(itineraryApi.update).toHaveBeenCalledWith('stop', expect.objectContaining({
    startTime: '23:15', endTime: '00:20',
  }));
});

it('blocks invalid custom values and allows clearing an existing duration', async () => {
  const onClose = jest.fn();
  render(<EditItemModal item={item} onClose={onClose} />);
  const save = screen.getByRole('button', { name: 'Save Changes' });
  for (const value of ['0', '-10', '5.5', '1440', '1e2']) {
    change(duration(), value);
    expect(save).toBeDisabled();
    expect(duration()).toHaveAttribute('aria-invalid', 'true');
  }
  expect(itineraryApi.update).not.toHaveBeenCalled();
  change(duration(), '');
  expect(screen.getByLabelText('End')).toHaveValue('');
  fireEvent.click(save);
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(itineraryApi.update).toHaveBeenCalledWith('stop', expect.objectContaining({ endTime: '' }));
});
