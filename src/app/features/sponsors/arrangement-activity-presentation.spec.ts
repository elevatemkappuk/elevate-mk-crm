import { ArrangementActivityEvent } from '../../core/sponsors/sponsors.types';
import { arrangementActivityTimeline } from './arrangement-activity-presentation';

describe('arrangementActivityTimeline', () => {
  it('uses the backend operation label instead of the generic audit action', () => {
    const event = {
      id: 4, action: 'EVENT_UPDATED', label: 'Agreement document uploaded', occurred_at: '2026-12-08T10:00:00Z',
      entity_type: 'SponsorshipAgreementDocument', entity_id: '8', actor: null, fields: ['file_size'],
    } as ArrangementActivityEvent;
    expect(arrangementActivityTimeline(event).title).toBe('Agreement document uploaded');
    expect(arrangementActivityTimeline(event).actor).toBe('System');
  });

  it('uses destructive presentation for cancelled arrangements', () => {
    const event = { id: 5, action: 'EVENT_UPDATED', label: 'Arrangement cancelled', occurred_at: '2026-12-08T10:00:00Z', entity_type: 'SponsorshipArrangement', entity_id: '9', actor: null, fields: [] } as ArrangementActivityEvent;
    expect(arrangementActivityTimeline(event).tone).toBe('danger');
  });

  it('uses lifecycle-specific icons and persisted status changes', () => {
    const terminated = { id: 51, action: 'EVENT_UPDATED', label: 'Arrangement terminated', occurred_at: '2026-12-08T10:00:00Z', entity_type: 'SponsorshipArrangement', entity_id: '9', actor: null, fields: [], changes: { status: { from: 'CONFIRMED', to: 'TERMINATED' } }, status_before: 'CONFIRMED', status_after: 'TERMINATED', reason: 'Agreement ended early' } as ArrangementActivityEvent;
    const cancelled = { ...terminated, id: 52, label: 'Arrangement cancelled', status_after: 'CANCELLED', changes: { status: { from: 'DRAFT', to: 'CANCELLED' } } } as ArrangementActivityEvent;
    expect(arrangementActivityTimeline(terminated).icon_path).toContain('M12 3a9 9');
    expect(arrangementActivityTimeline(terminated).changes).toEqual([]);
    expect(arrangementActivityTimeline(cancelled).icon_path).toContain('m-3 6');
  });

  it('does not expose legacy lifecycle fields as generic Updated rows', () => {
    const event = { id: 53, action: 'EVENT_UPDATED', label: 'Arrangement terminated', occurred_at: '2026-12-08T10:00:00Z', entity_type: 'SponsorshipArrangement', entity_id: '9', actor: null, fields: ['status', 'reason'] } as ArrangementActivityEvent;
    expect(arrangementActivityTimeline(event).changes).toEqual([]);
  });

  it('preserves arrangement context, reason, actor name and status transition', () => {
    const event = {
      id: 6, action: 'EVENT_UPDATED', label: 'Public recognition withdrawn', occurred_at: '2026-12-08T10:00:00Z',
      entity_type: 'SponsorshipArrangement', entity_id: '9', actor: { id: 2, display_name: 'Arrangement Admin', email: null },
      fields: [], reason: 'Sponsor requested privacy', context: { event_name: 'Winter Event', arrangement_label: 'Sponsorship arrangement' },
      status_before: 'AUTHORISED', status_after: 'WITHDRAWN',
    } as ArrangementActivityEvent;
    const result = arrangementActivityTimeline(event);
    expect(result.actor).toBe('Arrangement Admin');
    expect(result.target).toBe('Winter Event');
    expect(result.reason).toBe('Sponsor requested privacy');
    expect(result.status_after).toBe('WITHDRAWN');
  });

  it('uses Event as the target label and eye-off for recognition withdrawal', () => {
    const event = {
      id: 7, action: 'EVENT_UPDATED', label: 'Public recognition withdrawn', occurred_at: '2026-12-08T10:00:00Z',
      entity_type: 'SponsorshipArrangement', entity_id: '9', actor: null, fields: [],
      context: { event_name: 'Winter Event', arrangement_label: 'Sponsorship arrangement' },
    } as ArrangementActivityEvent;
    const result = arrangementActivityTimeline(event);
    expect(result.target_label).toBe('Event');
    expect(result.icon_path).toContain('m3 3');
  });

  it('renders persisted amendment values and formats financial changes as GBP', () => {
    const event = {
      id: 8, action: 'EVENT_UPDATED', label: 'Arrangement amended', occurred_at: '2026-12-08T10:00:00Z',
      entity_type: 'SponsorshipArrangement', entity_id: '9', actor: null, fields: ['agreed_amount'],
      reason: 'Updated sponsorship commitment',
      changes: {
        agreed_amount: { from: '10000.00', to: '15000.00' },
        received_amount: { from: '2000.00', to: '5000.00' },
      },
    } as ArrangementActivityEvent;
    const result = arrangementActivityTimeline(event);
    expect(result.reason).toBe('Updated sponsorship commitment');
    expect(result.changes).toEqual([
      { label: 'Agreed Amount', from: '£10,000.00', to: '£15,000.00' },
      { label: 'Received Amount', from: '£2,000.00', to: '£5,000.00' },
    ]);
  });

  it('presents renewal lineage as a linked related arrangement without amendment fields', () => {
    const event = {
      id: 9, action: 'EVENT_UPDATED', label: 'Arrangement renewed', occurred_at: '2026-12-08T10:00:00Z',
      entity_type: 'SponsorshipArrangement', entity_id: '12', actor: null, fields: ['renewal_of', 'reason'],
      context: { related_arrangement: { id: 8, sponsor_name: 'Example Sponsor', start_date: '2026-01-01', end_date: '2026-12-31', effective_status: 'ENDED', agreed_amount: '1250.00' } },
      reason: 'Prepare the next period',
    } as ArrangementActivityEvent;
    const result = arrangementActivityTimeline(event);
    expect(result.icon_path).toContain('M3 12a9');
    expect(result.target).toBe('Arrangement #8');
    expect(result.target_url).toBe('/sponsorship-arrangements/8');
    expect(result.changes).toEqual([]);
  });
});
