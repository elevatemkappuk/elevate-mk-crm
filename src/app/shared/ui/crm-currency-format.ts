const GBP_FORMATTER = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats an API decimal string without converting it through binary arithmetic. */
export function formatGbp(value: string | number | null | undefined, nullLabel = 'Not recorded'): string {
  if (value === null || value === undefined || value === '') return nullLabel;
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? GBP_FORMATTER.format(numeric) : nullLabel;
}
