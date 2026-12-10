import { describe, expect, it } from 'vitest';

import { formatAgendaStartBoundary, formatEventScheduleRange, localInputToZonedIso, zonedIsoToLocalInput } from './event-schedule-format';

describe('event schedule formatting', () => {
  it('keeps same-day schedules compact and includes both dates for overnight schedules', () => {
    expect(formatEventScheduleRange('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', 'Europe/London')).toContain('10:00');
    expect(formatEventScheduleRange('2027-01-10T23:00:00Z', '2027-01-11T01:00:00Z', 'Europe/London')).toContain('11 Jan');
  });

  it('describes the inclusive start and exclusive end boundary', () => {
    expect(formatAgendaStartBoundary('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', 'Europe/London')).toContain('before');
  });

  it('converts Event-local values independently of the browser timezone and rejects DST gaps', () => {
    const value = localInputToZonedIso('2027-01-10T10:00', 'America/New_York');
    expect(value).toBe('2027-01-10T15:00:00.000Z');
    expect(zonedIsoToLocalInput(value!, 'America/New_York')).toBe('2027-01-10T10:00');
    expect(localInputToZonedIso('2027-03-14T02:30', 'America/New_York')).toBeNull();
  });
});
