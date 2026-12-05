import { formatSeriesDateTime, formatSeriesDuration, formatSeriesRecurrence } from './event-series-formatting';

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
});
