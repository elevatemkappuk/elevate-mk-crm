import { eventTemporalPresentation } from './event-temporal-status';

describe('eventTemporalPresentation', () => {
  const now = new Date('2026-12-06T12:00:00Z');

  it('derives Upcoming, In progress and Past from authoritative timestamps', () => {
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-06T13:00:00Z', end_at: '2026-12-06T14:00:00Z' }, now).label).toBe('Upcoming');
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-06T11:00:00Z', end_at: '2026-12-06T13:00:00Z' }, now).label).toBe('In progress');
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-06T09:00:00Z', end_at: '2026-12-06T11:00:00Z' }, now).label).toBe('Past');
  });

  it('handles multi-day events and timestamp timezone offsets as instants', () => {
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-05T20:00:00-05:00', end_at: '2026-12-06T20:00:00-05:00' }, now).label).toBe('In progress');
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-06T13:00:00+01:00', end_at: '2026-12-06T14:00:00+01:00' }, now).label).toBe('In progress');
  });

  it('preserves explicit lifecycle precedence and identifies unpublished drafts', () => {
    const schedule = { status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-05T09:00:00Z', end_at: '2026-12-05T10:00:00Z' };
    expect(eventTemporalPresentation({ ...schedule, status: 'COMPLETED' }, now).label).toBe('Completed');
    expect(eventTemporalPresentation({ ...schedule, status: 'CANCELLED' }, now).label).toBe('Cancelled');
    expect(eventTemporalPresentation({ ...schedule, status: 'POSTPONED' }, now).label).toBe('Postponed');
    expect(eventTemporalPresentation({ ...schedule, publication_status: 'UNPUBLISHED' }, now).label).toBe('Draft');
  });

  it('retains the lifecycle label when scheduling information is insufficient', () => {
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: null, end_at: null }, now).label).toBe('Scheduled');
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: '2026-12-06T11:00:00Z', end_at: null }, now).label).toBe('Scheduled');
    expect(eventTemporalPresentation({ status: 'SCHEDULED', publication_status: 'PUBLISHED', start_at: 'not-a-date', end_at: '2026-12-06T13:00:00Z' }, now).label).toBe('Scheduled');
  });
});
