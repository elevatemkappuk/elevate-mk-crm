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

  it('keeps recorded reason, target context and status transitions', () => {
    const event = {
      id: 6, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z',
      actor: { id: 8, display_name: 'Ava Staff', email: null }, changes: {},
      metadata: { operation: 'RECOGNITION_SUPPRESSION_UPDATED' },
      reason: 'Sponsor requested privacy',
      context: { event_name: 'Winter Event', arrangement_label: 'Sponsorship arrangement' },
      status_before: 'VISIBLE', status_after: 'HIDDEN',
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.title).toBe('Recognition hiding updated');
    expect(result.actor).toBe('Ava Staff');
    expect(result.target).toBe('Winter Event · Sponsorship arrangement');
    expect(result.reason).toBe('Sponsor requested privacy');
    expect(result.status_before).toBe('VISIBLE');
    expect(result.status_after).toBe('HIDDEN');
  });

  it('does not require private change fields to present a safe status transition', () => {
    const event = {
      id: 7, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: {}, metadata: { operation: 'RECOGNITION_SUPPRESSION_UPDATED' },
      status_before: 'VISIBLE', status_after: 'HIDDEN',
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.status_before).toBe('VISIBLE');
    expect(result.status_after).toBe('HIDDEN');
  });

  it('uses contextual target labels and action-specific recognition icons', () => {
    const event = {
      id: 8, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: { status: { from: 'PRIVATE', to: 'AUTHORISED' } },
      metadata: { operation: 'SPONSOR_ARRANGEMENT_PUBLIC_RECOGNITION_AUTHORIZED' },
      context: { event_name: 'Winter Event', arrangement_label: 'Sponsorship arrangement' },
      status_before: 'PRIVATE', status_after: 'AUTHORISED',
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.target_label).toBe('Event');
    expect(result.changes?.[0]).toEqual({ label: 'Status', from: 'PRIVATE', to: 'AUTHORISED' });
    expect(result.icon_path).toContain('m5 12');
  });
});
