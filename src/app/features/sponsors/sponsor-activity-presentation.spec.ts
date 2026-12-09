import { SponsorActivityEvent } from '../../core/sponsors/sponsors.types';
import { formatGbp } from '../../shared/ui/crm-currency-format';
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

  it('uses archive lifecycle icons and does not render generic change rows', () => {
    const archived = { id: 51, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null, changes: {}, metadata: { operation: 'EVENT_ARCHIVED', fields: ['is_archived'] }, reason: 'Sponsor requested archival', status_before: 'ACTIVE', status_after: 'ARCHIVED' } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(archived);
    expect(result.title).toBe('Sponsor archived');
    expect(result.icon_path).toContain('M3 7h18');
    expect(result.changes).toEqual([]);
    expect(result.reason).toBe('Sponsor requested archival');
  });

  it('uses lifecycle icons and removes legacy lifecycle-only Updated rows', () => {
    const terminated = { id: 53, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null, changes: { status: { changed: true }, reason: { changed: true } }, metadata: { operation: 'SPONSOR_ARRANGEMENT_TERMINATED', fields: ['status', 'reason'] } } as SponsorActivityEvent;
    const cancelled = { ...terminated, id: 54, metadata: { operation: 'SPONSOR_ARRANGEMENT_CANCELLED', fields: ['status', 'reason'] } } as SponsorActivityEvent;
    expect(sponsorActivityTimeline(terminated).icon_path).toContain('M12 3a9 9');
    expect(sponsorActivityTimeline(cancelled).icon_path).toContain('m-3 6');
    expect(sponsorActivityTimeline(terminated).changes).toEqual([]);
  });

  it('retains unrelated changes while removing a duplicated lifecycle status field', () => {
    const event = {
      id: 52, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: { is_archived: { from: 'ACTIVE', to: 'ARCHIVED' }, agreement_summary: { from: 'Old', to: 'New' } },
      metadata: { operation: 'SPONSOR_UPDATED', fields: ['is_archived', 'agreement_summary'] },
      status_before: 'ACTIVE', status_after: 'ARCHIVED',
    } as SponsorActivityEvent;
    expect(sponsorActivityTimeline(event).changes).toEqual([{ label: 'Agreement Summary', from: 'Old', to: 'New' }]);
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

  it('renders persisted amendment values and keeps legacy evidence limitations explicit', () => {
    const event = {
      id: 9, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: {
        agreement_summary: { from: 'Initial terms', to: 'Updated terms' },
        agreed_amount: { from: '10000.00', to: '15000.00' },
        received_amount: { from: '2000.00', to: '5000.00' },
      },
      metadata: { operation: 'SPONSOR_ARRANGEMENT_AMENDED', fields: ['agreement_summary', 'agreed_amount', 'received_amount'] },
      reason: 'Updated sponsorship commitment',
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.reason).toBe('Updated sponsorship commitment');
    expect(result.changes).toEqual([
      { label: 'Agreement Summary', from: 'Initial terms', to: 'Updated terms' },
      { label: 'Agreed Amount', from: formatGbp('10000.00'), to: formatGbp('15000.00') },
      { label: 'Received Amount', from: formatGbp('2000.00'), to: formatGbp('5000.00') },
    ]);

    const legacy = { ...event, changes: { agreed_amount: { changed: true } }, reason: null } as SponsorActivityEvent;
    expect(sponsorActivityTimeline(legacy).changes?.[0]).toEqual({ label: 'Agreed Amount', to: 'Updated' });
  });

  it('formats only known monetary amendment fields, including explicit null values', () => {
    const event = {
      id: 10, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: {
        received_amount: { from: '0.00', to: '1250000.00' },
        agreement_summary: { from: null, to: 'Agreed terms' },
        unrelated_numeric_field: { from: '1234.5', to: '5678.9' },
      },
      metadata: { operation: 'SPONSOR_ARRANGEMENT_AMENDED' },
    } as SponsorActivityEvent;
    const changes = sponsorActivityTimeline(event).changes;
    expect(changes).toContainEqual({ label: 'Received Amount', from: formatGbp('0.00'), to: formatGbp('1250000.00') });
    expect(changes).toContainEqual({ label: 'Agreement Summary', from: 'Not recorded', to: 'Agreed terms' });
    expect(changes).toContainEqual({ label: 'Unrelated Numeric Field', from: '1234.5', to: '5678.9' });
  });

  it('links renewal activity to the verified predecessor and does not project submitted fields as changes', () => {
    const event = {
      id: 11, action: 'EVENT_UPDATED', occurred_at: '2026-12-08T10:00:00Z', actor: null,
      changes: {}, metadata: { operation: 'SPONSOR_ARRANGEMENT_RENEWED', fields: ['renewal_of', 'reason'] },
      context: { renewed_from: { id: 8, sponsor_name: 'Example Sponsor', start_date: '2026-01-01', end_date: '2026-12-31', effective_status: 'ENDED', agreed_amount: '1250.00' } },
    } as SponsorActivityEvent;
    const result = sponsorActivityTimeline(event);
    expect(result.title).toBe('Arrangement renewed');
    expect(result.icon_path).toContain('M3 12a9');
    expect(result.target_url).toBe('/sponsorship-arrangements/8');
    expect(result.changes).toEqual([]);
  });
});
