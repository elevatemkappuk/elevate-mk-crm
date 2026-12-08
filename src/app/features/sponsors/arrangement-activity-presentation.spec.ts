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
});
