import { budgetDecimalSeparator, budgetDraftUnchanged, formatActivityBudget, parseActivityBudget, searchActivityCurrencies } from '@/lib/activityCurrencies';

describe('TRAV-6 activity budget currency', () => {
  it('finds currencies by country, code and name', () => {
    expect(searchActivityCurrencies('Vietnam').map(entry => entry.code)).toContain('VND');
    expect(searchActivityCurrencies('AUD').map(entry => entry.code)).toContain('AUD');
    expect(searchActivityCurrencies('Kuwaiti dinar').map(entry => entry.code)).toContain('KWD');
    expect(searchActivityCurrencies('South Korea').map(entry => entry.code)).toContain('KRW');
    expect(searchActivityCurrencies('Turkey').map(entry => entry.code)).toContain('TRY');
    expect(searchActivityCurrencies('XAD')).toHaveLength(0);
    expect(searchActivityCurrencies('VED')).toHaveLength(0);
  });

  it('validates an explicit currency and its minor units without rounding', () => {
    expect(parseActivityBudget('', '')).toEqual({ budget: null, budgetCurrency: null });
    expect(parseActivityBudget('0', 'AUD')).toEqual({ budget: 0, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('150000', 'VND')).toEqual({ budget: 150000, budgetCurrency: 'VND' });
    expect(parseActivityBudget('25.50', 'AUD')).toEqual({ budget: 25.5, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('1.234', 'KWD')).toEqual({ budget: 1.234, budgetCurrency: 'KWD' });
    expect(parseActivityBudget('1.2', 'JPY')).toHaveProperty('error');
    expect(parseActivityBudget('1.234', 'AUD')).toHaveProperty('error');
    expect(parseActivityBudget('25.50', '')).toEqual({ budget: 25.5, budgetCurrency: null });
    expect(parseActivityBudget('1.234', '')).toHaveProperty('error');
    expect(parseActivityBudget('1', 'XXX')).toHaveProperty('error');
    expect(parseActivityBudget('-1', 'AUD')).toHaveProperty('error');
    expect(parseActivityBudget('9007199254740993', 'VND')).toHaveProperty('error');
    expect(parseActivityBudget('1000000000000000.13', 'AUD', '.')).toHaveProperty('error');
    expect(parseActivityBudget('25,50', 'AUD', ',')).toEqual({ budget: 25.5, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('1.000', 'AUD', ',')).toHaveProperty('error');
    expect(parseActivityBudget('٢٥٫٥٠', 'AUD', '٫', 'ar-EG')).toEqual({ budget: 25.5, budgetCurrency: 'AUD' });
    expect(parseActivityBudget('١٬٠٠٠', 'AUD', '٫', 'ar-EG')).toHaveProperty('error');
    expect(budgetDraftUnchanged('', 'AUD', null, null)).toBe(true);
    expect(budgetDraftUnchanged('1e-7', '', 1e-7, null, 'en-US')).toBe(true);
  });

  it('shows only recorded budget information', () => {
    expect(formatActivityBudget(25.5, 'AUD')).toBe('AUD 25.50');
    expect(formatActivityBudget(150000, 'VND')).toBe('VND 150,000');
    expect(formatActivityBudget(0, null)).toBe('$0');
    expect(formatActivityBudget(25.5)).toBe('$25.5');
    expect(formatActivityBudget(null, 'USD')).toBe('');
    expect(formatActivityBudget(undefined)).toBe('');
  });

  it('detects decimal separators without Intl.NumberFormat.formatToParts (Hermes)', () => {
    const original = Intl.NumberFormat.prototype.formatToParts;
    Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(budgetDecimalSeparator('en-US')).toBe('.');
      expect(budgetDecimalSeparator('de-DE')).toBe(',');
      expect(budgetDecimalSeparator('ar-EG')).toBe('٫');
      expect(parseActivityBudget('25.50', 'AUD')).toEqual({ budget: 25.5, budgetCurrency: 'AUD' });
    } finally {
      Object.defineProperty(Intl.NumberFormat.prototype, 'formatToParts', {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });
});
