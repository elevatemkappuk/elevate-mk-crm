import { formatGbp } from './crm-currency-format';

describe('formatGbp', () => {
  it('uses en-GB separators and two decimal places', () => {
    expect(formatGbp('1250000')).toBe('£1,250,000.00');
  });

  it('distinguishes zero and null', () => {
    expect(formatGbp('0')).toBe('£0.00');
    expect(formatGbp(null)).toBe('Not recorded');
  });
});
