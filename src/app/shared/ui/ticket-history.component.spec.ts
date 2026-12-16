import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TicketHistoryComponent } from './ticket-history.component';

describe('TicketHistoryComponent', () => {
  let fixture: ComponentFixture<TicketHistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TicketHistoryComponent] }).compileComponents();
    fixture = TestBed.createComponent(TicketHistoryComponent);
  });

  it('labels revoked tickets as Invalidated and sorts previous tickets newest first', () => {
    const component = fixture.componentInstance;
    const older = { public_id: 'ticket-old', status: 'REVOKED', is_current: false, effective_valid: false, invalidity_reasons: [], recorded_reason: 'registration_cancelled', created_at: '2026-01-01T10:00:00Z', replaced_at: null, revoked_at: '2026-01-02T10:00:00Z' };
    const newer = { ...older, public_id: 'ticket-new', status: 'ISSUED', created_at: '2026-02-01T10:00:00Z', revoked_at: null };
    fixture.componentRef.setInput('history', [older, newer]);
    expect(component.statusLabel(older)).toBe('Invalidated');
    expect(component.statusTone(older)).toBe('error');
    expect(component.previousTickets().map(ticket => ticket.public_id)).toEqual(['ticket-new', 'ticket-old']);
  });

  it('excludes the current ticket from previous tickets, including a suspended current ticket', () => {
    const component = fixture.componentInstance;
    const current = { public_id: 'ticket-current', status: 'ISSUED', is_current: true, effective_valid: false, invalidity_reasons: ['Account deactivated'], created_at: '2026-03-01T10:00:00Z', replaced_at: null, revoked_at: null };
    const previous = { ...current, public_id: 'ticket-previous', is_current: false, effective_valid: false, invalidity_reasons: [], created_at: '2026-02-01T10:00:00Z', status: 'REPLACED' };
    fixture.componentRef.setInput('current', current);
    fixture.componentRef.setInput('history', [previous, current]);

    expect(component.previousTickets().map(ticket => ticket.public_id)).toEqual(['ticket-previous']);
  });

  it('labels permanently replaced tickets as Replaced rather than Suspended', () => {
    const component = fixture.componentInstance;
    const replaced = { public_id: 'ticket-replaced', status: 'REPLACED', is_current: false, effective_valid: false, invalidity_reasons: [], recorded_reason: 'ticket_replaced', created_at: '2026-01-01T10:00:00Z', replaced_at: '2026-02-01T10:00:00Z', revoked_at: null };

    expect(component.statusLabel(replaced)).toBe('Replaced');
    expect(component.statusTone(replaced)).toBe('archived');
  });

  it('explains recorded replacement, cancellation and expiry reasons without guessing unknown revocations', () => {
    const component = fixture.componentInstance;
    const replaced = { public_id: 'ticket-replaced', status: 'REPLACED', is_current: false, effective_valid: false, invalidity_reasons: ['TICKET_NOT_CURRENT'], created_at: '2026-01-01T10:00:00Z', replaced_at: '2026-02-01T10:00:00Z', revoked_at: null };
    const cancelled = { public_id: 'ticket-cancelled', status: 'REVOKED', is_current: false, effective_valid: false, invalidity_reasons: [], recorded_reason: 'registration_cancelled', created_at: '2026-01-01T10:00:00Z', replaced_at: null, revoked_at: '2026-02-01T10:00:00Z' };
    const expired = { ...cancelled, public_id: 'ticket-expired', recorded_reason: 'reconfirmation_expired' };
    fixture.componentRef.setInput('registrationLifecycle', 'CANCELLED');

    expect(component.restrictionDescriptions(replaced)).toEqual(['This ticket was replaced.']);
    expect(component.restrictionDescriptions(cancelled)).toEqual(['The registration was cancelled.']);
    expect(component.restrictionDescriptions(expired)).toEqual(['The reconfirmation deadline passed.']);
    expect(component.restrictionDescription('TICKET_NOT_CURRENT')).toBe('This ticket is no longer current.');
  });

  it('maps pending reconfirmation restrictions to staff-friendly warning text', () => {
    const component = fixture.componentInstance;
    const ticket = { public_id: 'ticket-pending', status: 'ISSUED', is_current: true, effective_valid: false, invalidity_reasons: ['REGISTRATION_NOT_CONFIRMED', 'ACCOUNT_INACTIVE'], created_at: '2026-03-01T10:00:00Z', replaced_at: null, revoked_at: null };
    fixture.componentRef.setInput('registrationLifecycle', 'PENDING_RECONFIRMATION');
    fixture.componentRef.setInput('reconfirmationDeadline', '2026-03-03T10:00:00Z');

    expect(component.ticketHeading(ticket)).toBe('Awaiting reconfirmation');
    expect(component.restrictionDescriptions(ticket)).toEqual(['Awaiting reconfirmation.', 'The associated account is inactive.']);
    expect(component.statusTone(ticket)).toBe('warning');
  });

  it('explains cancelled Event suspension without exposing backend codes', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('eventStatus', 'CANCELLED');
    expect(component.restrictionDescription('EVENT_INVALID')).toContain('Event has been cancelled');
    expect(component.restrictionDescription('EVENT_INVALID')).not.toContain('EVENT_INVALID');
    const ticket = { public_id: 'ticket-cancelled-event', status: 'ISSUED', is_current: true, effective_valid: false, invalidity_reasons: ['EVENT_INVALID'], created_at: '2026-01-01T10:00:00Z', replaced_at: null, revoked_at: null };
    expect(component.statusLabel(ticket)).toBe('Invalidated');
    expect(component.isAwaitingReconfirmation(ticket)).toBe(false);
  });

  it('explains when historical tickets remain but no current ticket exists', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('history', [{ public_id: 'ticket-old', status: 'REVOKED', is_current: false, effective_valid: false, invalidity_reasons: [], created_at: '2026-01-01T10:00:00Z', replaced_at: null, revoked_at: '2026-01-02T10:00:00Z' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No current ticket. Previously issued tickets are listed below.');
  });

  it('uses the never-issued empty state when there is no ticket history', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No ticket has been issued for this participation.');
  });

  it('renders safe notification status labels and keeps provider acceptance distinct from delivery', () => {
    const component = fixture.componentInstance;
    const notification = { notification_id: 1, notification_kind: 'TICKET_RESEND', status: 'SENT', resource_version: 2, ticket_reference: 'ticket-1', created_at: '2026-03-01T10:00:00Z', processing_started_at: null, provider_accepted_at: '2026-03-01T10:01:00Z', completed_at: '2026-03-01T10:01:00Z', available_at: null, attempts: 1, max_attempts: 5, failure_category: null };
    expect(component.notificationKindLabel(notification)).toBe('Ticket resend');
    expect(component.notificationStatusLabel(notification)).toBe('Provider accepted');
    expect(component.notificationExplanation(notification)).toContain('does not confirm inbox delivery');
    expect(component.notificationStatusLabel({ ...notification, status: 'FUTURE_STATUS' })).toBe('Status unavailable');
  });

  it('renders the empty notification history state', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No notification history is available for this participation.');
  });
});
