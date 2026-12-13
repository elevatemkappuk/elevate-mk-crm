import { EventActivity } from '../../core/events/events.types';
import { eventActivityTimeline } from './events-activity-presentation';

describe('Events activity presentation', () => {
  const entry = (overrides: Partial<EventActivity>): EventActivity => ({
    id: 1, action: 'EVENT_UPDATED', entity_type: 'EventMedia', occurred_at: '2030-02-03T10:00:00Z',
    actor_name: 'Ada Lovelace', changes: {}, operation: null, media: null, previous_media: null, ...overrides,
  });

  it('maps media creation to the shared timeline with actor, timestamp, filename fallback and plus icon', () => {
    const result = eventActivityTimeline(entry({
      operation: 'added',
      media: { title: '', filename: 'event-cover.webp', media_kind: 'IMAGE', purpose: 'COVER', source_type: 'UPLOAD', external_provider: '', access_mode: 'STAFF_ONLY', display_order: 0 },
    }), 'event');
    expect(result.title).toBe('Cover image added');
    expect(result.target).toBe('event-cover.webp · Image');
    expect(result.actor).toBe('Ada Lovelace');
    expect(result.occurred_at).toBe('2030-02-03T10:00:00Z');
    expect(result.icon_path).toBe('M12 3v18M3 12h18');
    expect(result.tone).toBe('success');
  });

  it('maps access changes and gallery positions without exposing unsupported fields', () => {
    const result = eventActivityTimeline(entry({
      operation: 'access_level_changed',
      media: { title: 'Agenda', filename: 'agenda.pdf', media_kind: 'DOCUMENT', purpose: 'RESOURCE', source_type: 'UPLOAD', external_provider: '', access_mode: 'PUBLIC', display_order: null },
      changes: {
        access_mode: { from: 'STAFF_ONLY', to: 'PUBLIC' },
        display_order: { from: 0, to: 2 },
        storage_object_key: { from: 'private/a', to: 'private/b' },
      },
    }), 'event');
    expect(result.title).toBe('Resource access level changed');
    expect(result.changes).toEqual([
      { label: 'Access level', from: 'Staff only', to: 'Public' },
      { label: 'Gallery position', from: '1', to: '3' },
    ]);
    expect(result.changes?.some(change => change.label.includes('storage'))).toBe(false);
  });

  it('uses a trash icon for removal and safe generic labels when legacy details are unavailable', () => {
    const removed = eventActivityTimeline(entry({ operation: 'removed' }), 'series');
    expect(removed.title).toBe('Media removed');
    expect(removed.icon_path).toContain('M4 7h16');
    expect(removed.target).toBeUndefined();
  });

  it('maps Event Series parent history using Series-specific labels', () => {
    const created = eventActivityTimeline(entry({ entity_type: 'EventSeries', operation: 'series_created', media: null }), 'series');
    const updated = eventActivityTimeline(entry({ entity_type: 'EventSeries', operation: null, media: null }), 'series');
    expect(created.title).toBe('Event Series created');
    expect(updated.title).toBe('Event Series updated');
  });

  it('preserves the established green check for successful Event publication', () => {
    const result = eventActivityTimeline(entry({ action: 'EVENT_PUBLISHED', entity_type: 'Event', operation: null }), 'event');
    expect(result.title).toBe('Event published');
    expect(result.icon_path).toBe('M5 12 9 16 19 6');
    expect(result.tone).toBe('success');
  });

  it('renders recorded ticket reasons and structured ticket details without exposing credentials', () => {
    const result = eventActivityTimeline(entry({
      action: 'EVENT_TICKET_INVALIDATED', entity_type: 'EventParticipation', category: 'TICKET_OPERATIONS',
      operation_title: 'Ticket invalidated', reason: 'reconfirmation_expired',
      ticket_public_id: 'ticket-123', effective_cancellation_deadline: '2030-02-04T10:00:00Z',
    }), 'event');
    expect(result.reason).toBe('Reconfirmation expiry');
    expect(result.changes).toContainEqual({ label: 'Ticket reference', to: 'Ticket 123' });
    expect(result.changes).toContainEqual({ label: 'Effective cancellation deadline', to: '4 Feb 2030, 10:00' });
  });

  it('omits a missing public ticket reference without adding a placeholder', () => {
    const result = eventActivityTimeline(entry({ action: 'EVENT_TICKET_INVALIDATED', entity_type: 'EventParticipation', category: 'TICKET_OPERATIONS', ticket_public_id: null }), 'event');
    expect(result.changes?.some(change => change.label === 'Ticket reference')).toBe(false);
  });

  it('does not duplicate a public ticket reference already projected from structured values', () => {
    const result = eventActivityTimeline(entry({
      action: 'EVENT_TICKET_REPLACED', entity_type: 'EventParticipation', category: 'TICKET_OPERATIONS', ticket_public_id: 'ticket-123',
      resulting_values: { ticket_public_id: 'ticket-123' },
    }), 'event');
    expect(result.changes?.filter(change => change.label === 'Ticket reference')).toEqual([{ label: 'Ticket reference', to: 'Ticket 123' }]);
  });

  it('projects only the public ticket identifier and not credential material', () => {
    const result = eventActivityTimeline(entry({
      action: 'EVENT_TICKET_REPLACED', entity_type: 'EventParticipation', category: 'TICKET_OPERATIONS', ticket_public_id: 'ticket-123',
      previous_values: { credential: 'raw-qr-secret', credential_digest: 'digest-value' },
      resulting_values: { encrypted_credential: 'ciphertext-value', nonce: 'nonce-value' },
    }), 'event');
    expect(result.changes).toContainEqual({ label: 'Ticket reference', to: 'Ticket 123' });
    expect(JSON.stringify(result.changes)).not.toMatch(/raw-qr-secret|digest-value|ciphertext-value|nonce-value/);
  });

  it('projects an authorized cancellation deadline override with its effective deadline', () => {
    const result = eventActivityTimeline(entry({
      action: 'EVENT_REGISTRATION_OVERRIDE', entity_type: 'EventParticipation', category: 'ADMINISTRATIVE_OVERRIDES',
      operation_title: 'Administrative override', overridden_restriction: 'CANCELLATION_DEADLINE',
      effective_cancellation_deadline: '2030-02-04T10:00:00Z', override_justification: 'Approved correction',
    }), 'event');
    expect(result.title).toBe('Cancellation deadline overridden');
    expect(result.changes).toContainEqual({ label: 'Overridden restriction', to: 'Cancellation deadline' });
    expect(result.changes).toContainEqual({ label: 'Effective cancellation deadline', to: '4 Feb 2030, 10:00' });
  });

  it('keeps historical overrides generic when authoritative deadline metadata is unavailable', () => {
    const result = eventActivityTimeline(entry({
      action: 'EVENT_REGISTRATION_OVERRIDE', entity_type: 'EventParticipation', category: 'ADMINISTRATIVE_OVERRIDES',
      operation_title: 'Administrative override',
    }), 'event');
    expect(result.title).toBe('Administrative override');
  });

  it('uses operation-specific titles for authoritative configuration override metadata', () => {
    expect(eventActivityTimeline(entry({ action: 'EVENT_REGISTRATION_OVERRIDE', overridden_restriction: 'REGISTRATION_OPEN_AT' }), 'event').title).toBe('Registration opening date overridden');
    expect(eventActivityTimeline(entry({ action: 'EVENT_REGISTRATION_OVERRIDE', overridden_restriction: 'REGISTRATION_CLOSE_AT' }), 'event').title).toBe('Registration closing date overridden');
    expect(eventActivityTimeline(entry({ action: 'EVENT_REGISTRATION_OVERRIDE', overridden_restriction: 'IS_PAUSED' }), 'event').title).toBe('Registration pause overridden');
  });
});
