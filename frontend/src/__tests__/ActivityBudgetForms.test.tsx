import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import { itineraryApi } from '@/lib/api';
import type { ItineraryItem } from '@/types';

jest.mock('@/lib/api', () => ({ itineraryApi: { create: jest.fn(), update: jest.fn() } }));

const legacy: ItineraryItem = {
  id: 'lantern', tripId: 'trip', createdById: 'planner', title: 'Lantern workshop',
  dayIndex: 0, order: 0, budget: 80, budgetCurrency: null,
  createdAt: '2026-01-01', updatedAt: '2026-01-01',
  createdBy: { id: 'planner', email: 'planner@example.test', name: 'Planner' },
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(itineraryApi.create).mockResolvedValue({ data: legacy });
  jest.mocked(itineraryApi.update).mockResolvedValue({ data: legacy });
});

test('TRAV-6: an unrelated edit omits both legacy budget fields', async () => {
  render(<EditItemModal item={legacy} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Lantern workshop in Hoi An' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledTimes(1));
  const payload = jest.mocked(itineraryApi.update).mock.calls[0][1];
  expect(payload).not.toHaveProperty('budget');
  expect(payload).not.toHaveProperty('budgetCurrency');
});

test('TRAV-6: restoring an uncoded budget omits it on save', async () => {
  render(<EditItemModal item={legacy} onClose={jest.fn()} />);
  const amount = screen.getByLabelText('Amount');
  fireEvent.change(amount, { target: { value: '81' } });
  fireEvent.change(amount, { target: { value: '80' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledTimes(1));
  const payload = jest.mocked(itineraryApi.update).mock.calls[0][1];
  expect(payload).not.toHaveProperty('budget');
  expect(payload).not.toHaveProperty('budgetCurrency');
});

test('TRAV-6: choosing a currency for an empty budget does not clear a concurrent save', async () => {
  render(<EditItemModal item={{ ...legacy, budget: null }} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'AUD' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledTimes(1));
  expect(jest.mocked(itineraryApi.update).mock.calls[0][1]).not.toHaveProperty('budget');
  expect(jest.mocked(itineraryApi.update).mock.calls[0][1]).not.toHaveProperty('budgetCurrency');
});

test('TRAV-6: restoring a legacy exponent-form budget permits an unrelated edit', async () => {
  render(<EditItemModal item={{ ...legacy, budget: 1e-7 }} onClose={jest.fn()} />);
  const amount = screen.getByLabelText('Amount');
  fireEvent.change(amount, { target: { value: '1' } });
  fireEvent.change(amount, { target: { value: '1e-7' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledTimes(1));
  expect(jest.mocked(itineraryApi.update).mock.calls[0][1]).not.toHaveProperty('budget');
});

test('TRAV-11: a deliberate budget edit sends the pair-aware write version', async () => {
  render(<EditItemModal item={legacy} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '150000' } });
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'VND' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledWith('lantern', expect.objectContaining({ budget: 150000, budgetCurrency: 'VND', budgetWriteVersion: 1 })));
});

test('TRAV-6: a new zero budget needs a currency and then submits the pair', async () => {
  render(<AddItemModal tripId="trip" dayIndex={0} defaultOrder={0} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Airport train' } });
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a currency');
  expect(itineraryApi.create).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'AUD' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(itineraryApi.create).toHaveBeenCalledWith(expect.objectContaining({ budget: 0, budgetCurrency: 'AUD' })));
});
