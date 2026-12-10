import { normalizeCurrencyValue } from './crm-currency-input.component';

describe('normalizeCurrencyValue', () => {
  it('normalizes pasted GBP values without floating-point arithmetic', () => {
    expect(normalizeCurrencyValue('£1,234.5')).toBe('1234.50');
    expect(normalizeCurrencyValue('0')).toBe('0.00');
    expect(normalizeCurrencyValue('')).toBe('');
  });

  it('preserves malformed values for the control validator to reject', () => {
    expect(normalizeCurrencyValue('12.3.4')).toBe('12.3.4');
  });
});
