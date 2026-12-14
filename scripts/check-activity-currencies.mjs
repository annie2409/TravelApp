import { readFileSync } from 'node:fs';
import { CURRENCIES } from '../packages/shared/src/activityCurrencies.ts';

const source = readFileSync('packages/shared/src/activityCurrencies.ts', 'utf8');
for (const path of ['frontend/src/lib/activityCurrencies.ts', 'mobile/src/lib/activityCurrencies.ts']) {
  if (readFileSync(path, 'utf8') !== source) throw new Error(`${path} differs from the shared currency catalogue`);
}
const sql = readFileSync('supabase/migrations/20261214000000_activity_budget_currency.sql', 'utf8');
const lists = [...sql.matchAll(/"budgetCurrency" IN \(([^)]+)\)/g)].map(match => [...match[1].matchAll(/'([A-Z]{3})'/g)].map(code => code[1]));
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
if (lists.length !== 3 || !same(lists[0], CURRENCIES.map(c => c.code)) ||
    !same(lists[1], CURRENCIES.filter(c => c.digits === 0).map(c => c.code)) ||
    !same(lists[2], CURRENCIES.filter(c => c.digits === 3).map(c => c.code)) ||
    CURRENCIES.some(c => ![0, 2, 3].includes(c.digits))) {
  throw new Error('SQL currency codes or precision differ from the shared catalogue');
}
console.log('Currency catalogue mirrors and SQL precision agree.');
