import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import BudgetFields from '@/components/itinerary/BudgetFields';

function BudgetForm() {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('');
  return <BudgetFields amount={amount} currency={currency} onAmountChange={setAmount} onCurrencyChange={setCurrency} />;
}

test('TRAV-6: search by country and choose a currency without converting the amount', () => {
  render(<BudgetForm />);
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
  expect(currency).toHaveValue('VND');
});
