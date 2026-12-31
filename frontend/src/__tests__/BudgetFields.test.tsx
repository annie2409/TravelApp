import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CURRENCIES } from '@/lib/activityCurrencies';
import BudgetFields from '@/components/itinerary/BudgetFields';

function BudgetForm() {
  const [enabled, setEnabled] = useState(false);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('');
  return <BudgetFields enabled={enabled} onEnabledChange={setEnabled} amount={amount} currency={currency} onAmountChange={setAmount} onCurrencyChange={setCurrency} />;
}

test('TRAV-6: search by country and choose a currency without converting the amount', () => {
  render(<BudgetForm />);
  const toggle = screen.getByRole('checkbox', { name: 'Set budget' });
  expect(toggle).not.toBeChecked();
  expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(screen.getAllByRole('option')).toHaveLength(CURRENCIES.length + 1);
  const amount = screen.getByLabelText('Amount');
  const currency = screen.getByLabelText('Currency');
  expect(currency).toHaveValue('');
  fireEvent.change(amount, { target: { value: '150000' } });
  fireEvent.change(screen.getByLabelText('Search currency by country, name or code'), { target: { value: 'Vietnam' } });
  expect(screen.getByRole('option', { name: /VND/ })).toBeVisible();
  expect(currency).toHaveValue('');
  fireEvent.change(currency, { target: { value: 'VND' } });
  expect(currency).toHaveValue('VND');
  expect(amount).toHaveValue('150000');
  expect(screen.getByText('Changing currency does not convert the amount.')).toBeVisible();
  const search = screen.getByLabelText('Search currency by country, name or code');
  expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(false);
  expect(currency).toHaveFocus();
  fireEvent.click(toggle);
  expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Amount')).toHaveValue('150000');
  expect(screen.getByRole('combobox')).toHaveValue('VND');
  expect(screen.getAllByRole('option')).toHaveLength(CURRENCIES.length + 1);
});
