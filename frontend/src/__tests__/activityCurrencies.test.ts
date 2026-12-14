import { formatActivityBudget, parseActivityBudget, searchActivityCurrencies } from '@/lib/activityCurrencies';

describe('TRAV-6 activity budget currency', () => {
  it('finds currencies by country, code and name', () => {
    expect(searchActivityCurrencies('Vietnam').map(entry => entry.code)).toContain('VND');
    expect(searchActivityCurrencies('AUD').map(entry => entry.code)).toContain('AUD');
    expect(searchActivityCurrencies('Kuwaiti dinar').map(entry => entry.code)).toContain('KWD');
  });

  it('validates an explicit currency and its minor units without rounding', () => {
    expect(parseActivityBudget('', '')).toEqual({ budget: null, budgetCurrency: null });
    expect(parseActivityBudget('0', 'AUD')).toEqual({ budget: 0, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('150000', 'VND')).toEqual({ budget: 150000, budgetCurrency: 'VND' });
    expect(parseActivityBudget('25.50', 'AUD')).toEqual({ budget: 25.5, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('1.234', 'KWD')).toEqual({ budget: 1.234, budgetCurrency: 'KWD' });
    expect(parseActivityBudget('1.2', 'JPY')).toHaveProperty('error');
    expect(parseActivityBudget('1.234', 'AUD')).toHaveProperty('error');
    expect(parseActivityBudget('1', '')).toHaveProperty('error');
    expect(parseActivityBudget('-1', 'AUD')).toHaveProperty('error');
    expect(parseActivityBudget('9007199254740993', 'VND')).toHaveProperty('error');
  });

  it('shows explicit codes and identifies legacy dollar values', () => {
    expect(formatActivityBudget(25.5, 'AUD')).toBe('AUD 25.50');
    expect(formatActivityBudget(150000, 'VND')).toBe('VND 150,000');
    expect(formatActivityBudget(0, null)).toBe('$0 · Currency not recorded');
  });
});
