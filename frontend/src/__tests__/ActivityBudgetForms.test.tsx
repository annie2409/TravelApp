import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ActivityDetailModal from '@/components/itinerary/ActivityDetailModal';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import { itineraryApi } from '@/lib/api';
import type { ItineraryItem } from '@/types';

jest.mock('@/components/trip/TripComments', () => () => null);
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
  fireEvent.click(screen.getByRole('checkbox', { name: 'Set budget' }));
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

test.each([
  ['', null],
  ['0', 0],
  ['35.50', 35.5],
])('saves an optional amount of "%s" without assigning a currency', async (input, budget) => {
  render(<AddItemModal tripId="trip" dayIndex={0} defaultOrder={0} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Airport train' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Set budget' }));
  const amount = screen.getByLabelText('Amount');
  expect(amount).toHaveValue('');
  fireEvent.change(amount, { target: { value: input } });
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(itineraryApi.create).toHaveBeenCalledWith(expect.objectContaining({ budget, budgetCurrency: null })));
});

test('clearing a saved zero removes the amount and its currency', async () => {
  render(<EditItemModal item={{ ...legacy, budget: 0, budgetCurrency: 'AUD' }} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledWith('lantern',
    expect.objectContaining({ budget: null, budgetCurrency: null, budgetWriteVersion: 1 })));
});

test('details show time and location before a plain dollar amount and omit a missing budget', () => {
  const detail = (budget: number | null) => (
    <ActivityDetailModal item={{ ...legacy, budget, location: 'Hoi An', startTime: '12:00' }}
      tripStartDate={new Date(2026, 0, 1)} onClose={jest.fn()} onEdit={jest.fn()} onDelete={jest.fn()} />
  );
  const { rerender } = render(detail(80));
  const amount = screen.getByText('$80');
  for (const field of [screen.getByText('Hoi An'), screen.getByText(/12:00/)]) {
    expect(field.compareDocumentPosition(amount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  rerender(detail(null));
  expect(screen.queryByText('Budget')).not.toBeInTheDocument();
  expect(screen.queryByText('$0')).not.toBeInTheDocument();
});

test('unchecking a saved zero clears both fields and skips hidden validation', async () => {
  render(<EditItemModal item={{ ...legacy, budget: 0, budgetCurrency: 'AUD' }} onClose={jest.fn()} />);
  const toggle = screen.getByRole('checkbox', { name: 'Set budget' });
  expect(toggle).toBeChecked();
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: 'oops' } });
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(itineraryApi.update).toHaveBeenCalledWith('lantern',
    expect.objectContaining({ budget: null, budgetCurrency: null, budgetWriteVersion: 1 })));
});

test('new activities omit a disabled budget even after drafting an amount', async () => {
  render(<AddItemModal tripId="trip" dayIndex={0} defaultOrder={0} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Activity Name'), { target: { value: 'Dinner' } });
  const toggle = screen.getByRole('checkbox', { name: 'Set budget' });
  expect(toggle).not.toBeChecked();
  fireEvent.click(toggle);
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '30' } });
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
  await waitFor(() => expect(itineraryApi.create).toHaveBeenCalledWith(
    expect.objectContaining({ budget: null, budgetCurrency: null })));
});
