import { formatSeriesDateTime, formatSeriesDuration, formatSeriesGenerationBoundary, formatSeriesOccurrencePeriod, formatSeriesRecurrence } from './event-series-formatting';

describe('event series formatting', () => {
  it('formats timezone-less form values without converting their entered local time', () => {
    expect(formatSeriesDateTime('2026-12-12T11:48', 'Europe/London')).toEqual({ date: 'Saturday, 12 December 2026', time: '11:48 AM' });
  });

  it('uses the selected timezone for offset-bearing values', () => {
    expect(formatSeriesDateTime('2026-12-12T11:48:00Z', 'Europe/London')).toEqual({ date: 'Saturday, 12 December 2026', time: '11:48 AM' });
  });

  it('returns null for empty or invalid date values', () => {
    expect(formatSeriesDateTime('', 'Europe/London')).toBeNull();
    expect(formatSeriesDateTime('not-a-date', 'Europe/London')).toBeNull();
  });

  it('uses natural singular and plural recurrence and duration wording', () => {
    expect(formatSeriesRecurrence(1, 'WEEKLY')).toBe('Every week');
    expect(formatSeriesRecurrence(2, 'MONTHLY')).toBe('Every 2 months');
    expect(formatSeriesDuration(60)).toBe('1 hour');
    expect(formatSeriesDuration(90)).toBe('1 hour 30 minutes');
    expect(formatSeriesDuration(120)).toBe('2 hours');
  });

  it('formats date-only generation boundaries without a cutoff time', () => {
    expect(formatSeriesGenerationBoundary('2026-12-24T23:59:00Z', 'Europe/London')).toBe('Until 24 December 2026');
  });

  it('retains advanced time-specific generation boundaries', () => {
    expect(formatSeriesGenerationBoundary('2026-12-24T15:30:00Z', 'Europe/London')).toBe('Until 24 December 2026, 15:30');
  });

  it('formats same-day occurrence times with the Series timezone abbreviation', () => {
    expect(formatSeriesOccurrencePeriod('2030-01-15T18:00:00Z', '2030-01-15T19:00:00Z', 'Europe/London')).toEqual({ date: '15 Jan 2030', time: '18:00–19:00 GMT' });
  });

  it('shows both local dates when an occurrence spans midnight', () => {
    expect(formatSeriesOccurrencePeriod('2030-01-15T23:30:00Z', '2030-01-16T00:30:00Z', 'Europe/London')).toEqual({ date: '15 Jan 2030 – 16 Jan 2030', time: '23:30–00:30 GMT' });
  });
});
