'use client';

import { searchActivityCurrencies } from '@/lib/activityCurrencies';
import { useId, useState } from 'react';

type Props = {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  amount: string;
  currency: string;
  onAmountChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
};

export default function BudgetFields({ enabled, onEnabledChange, amount, currency, onAmountChange, onCurrencyChange }: Props) {
  const id = useId();
  const [search, setSearch] = useState('');
  const results = searchActivityCurrencies(search);
  return (
    <fieldset className="space-y-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-[var(--accent-primary)]"
          checked={enabled} onChange={event => {
            setSearch('');
            onEnabledChange(event.target.checked);
          }} />
        Set budget
      </label>
      {enabled && (
        <div className="space-y-2">
          <label htmlFor={`${id}-amount`} className="label">Amount</label>
          <input id={`${id}-amount`} className="input" type="text" inputMode="decimal" placeholder="Optional" value={amount} onChange={e => onAmountChange(e.target.value)} />
          <label htmlFor={`${id}-search`} className="label">Search currency by country, name or code</label>
          <input id={`${id}-search`} className="input" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              document.getElementById(`${id}-currency`)?.focus();
            }
          }} />
          <label htmlFor={`${id}-currency`} className="label">Currency</label>
          <select id={`${id}-currency`} className="input" value={currency} onChange={e => onCurrencyChange(e.target.value)}>
            <option value="">No currency selected</option>
            {results.map(entry => <option key={entry.code} value={entry.code}>{entry.code} · {entry.name}</option>)}
            {currency && !results.some(entry => entry.code === currency) && <option value={currency}>{currency}</option>}
          </select>
          <p className="text-xs text-[var(--text-muted)]">Changing currency does not convert the amount.</p>
        </div>
      )}
    </fieldset>
  );
}
