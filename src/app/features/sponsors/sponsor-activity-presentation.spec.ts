import { SponsorActivityEvent } from '../../core/sponsors/sponsors.types';
import { sponsorActivityTimeline } from './sponsor-activity-presentation';

describe('sponsorActivityTimeline', () => {
  it('projects branding activity with safe actor and contextual presentation', () => {
    const event = {
      id: 4, action: 'SPONSOR_BRANDING_REMOVED', occurred_at: '2026-12-08T10:00:00Z',
      actor: { id: 8, email: 'private@example.invalid' }, changes: {}, metadata: { operation: 'SPONSOR_BRANDING_REMOVED' },
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.title).toBe('Logo removed');
    expect(result.actor).toBe('Staff member');
    expect(result.tone).toBe('danger');
  });

  it('labels the shared update action as a Sponsor update', () => {
    const event = { id: 5, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null, changes: {}, metadata: {} } as SponsorActivityEvent;
    expect(sponsorActivityTimeline(event).title).toBe('Sponsor updated');
  });
});
