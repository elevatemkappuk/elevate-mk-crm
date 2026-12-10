import { localDateTimeInZone } from './event-completion-section.component';

describe('Event completion date-time conversion', () => {
  it('interprets entered values in the Event timezone across the London DST change', () => {
    expect(localDateTimeInZone('2030-07-01', '19:30', 'Europe/London')?.toISOString()).toBe('2030-07-01T18:30:00.000Z');
  });

  it('rejects a local time that does not exist during the spring DST transition', () => {
    expect(localDateTimeInZone('2030-03-31', '01:30', 'Europe/London')).toBeNull();
  });

  it('rejects malformed date or time values', () => {
    expect(localDateTimeInZone('31/03/2030', '01:30', 'Europe/London')).toBeNull();
    expect(localDateTimeInZone('2030-03-31', '25:00', 'Europe/London')).toBeNull();
  });
});
