import { describe, expect, it } from 'vitest';
import { eventParticipationSourceLabel } from './event-participation-presentation';

describe('eventParticipationSourceLabel', () => {
  it('maps user-facing Event participation sources without changing enum values', () => {
    expect(eventParticipationSourceLabel('NATIVE')).toBe('Community');
    expect(eventParticipationSourceLabel('STAFF')).toBe('Staff');
    expect(eventParticipationSourceLabel('EXTERNAL')).toBe('External');
    expect(eventParticipationSourceLabel('EVENTBRITE')).toBe('Eventbrite');
    expect(eventParticipationSourceLabel(null)).toBe('Historical');
  });
});
