import { CommonModule } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { EventTicketReference } from '../../core/events/events.types';
import { StatusBadgeComponent, StatusBadgeTone } from './status-badge.component';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-ticket-history',
  imports: [CommonModule, StatusBadgeComponent],
  templateUrl: './ticket-history.component.html',
  styleUrl: './ticket-history.component.css',
})
export class TicketHistoryComponent {
  readonly current = input<EventTicketReference | null>(null);
  readonly history = input<EventTicketReference[]>([]);
  readonly registrationLifecycle = input<string | null>(null);
  readonly reconfirmationDeadline = input<string | null>(null);
  readonly eventStatus = input<string | null>(null);
  readonly copiedReference = signal<string | null>(null);
  private readonly toast = inject(ToastService);

  previousTickets(): EventTicketReference[] {
    const currentId = this.current()?.public_id;
    return this.history()
      .filter(ticket => ticket.public_id !== currentId && !ticket.is_current)
      .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime());
  }

  statusLabel(ticket: EventTicketReference): string {
    if (ticket.status === 'REPLACED' || !!ticket.replaced_at) return 'Replaced';
    if (ticket.effective_status === 'REVOKED' || ticket.status === 'REVOKED' || !!ticket.revoked_at || ticket.invalidity_reasons.includes('RECONFIRMATION_EXPIRED')) return 'Invalidated';
    if (ticket.effective_valid) return 'Valid';
    return 'Suspended';
  }

  statusTone(ticket: EventTicketReference): StatusBadgeTone {
    const label = this.statusLabel(ticket);
    if (label === 'Invalidated') return 'error';
    if (label === 'Replaced') return 'archived';
    if (label === 'Valid') return 'success';
    return 'warning';
  }

  isAwaitingReconfirmation(ticket: EventTicketReference): boolean {
    return this.registrationLifecycle() === 'PENDING_RECONFIRMATION'
      && ticket.invalidity_reasons.includes('REGISTRATION_NOT_CONFIRMED');
  }

  ticketHeading(ticket: EventTicketReference): string {
    return this.isAwaitingReconfirmation(ticket) ? 'Awaiting reconfirmation' : 'Ticket';
  }

  restrictionDescriptions(ticket: EventTicketReference): string[] {
    if (!ticket.is_current) {
      if (ticket.recorded_reason) return [this.recordedReasonDescription(ticket.recorded_reason, ticket)];
      if (ticket.status === 'REPLACED' || ticket.replaced_at) return ['This ticket was replaced.'];
      return [];
    }
    return ticket.invalidity_reasons.map(reason => this.restrictionDescription(reason, ticket));
  }

  recordedReasonDescription(reason: string, ticket: EventTicketReference): string {
    const descriptions: Record<string, string> = {
      registration_cancelled: 'The registration was cancelled.',
      reconfirmation_expired: 'The reconfirmation deadline passed.',
      administrative_override: 'This ticket was invalidated by an authorized staff action.',
      ticket_replaced: 'This ticket was replaced.',
    };
    return descriptions[reason] ?? (ticket.status === 'REVOKED' ? 'This ticket was invalidated.' : 'This ticket is no longer current.');
  }

  restrictionDescription(reason: string, ticket?: EventTicketReference): string {
    const descriptions: Record<string, string> = {
      TICKET_NOT_CURRENT: 'This ticket is no longer current.',
      REGISTRATION_NOT_CONFIRMED: this.registrationLifecycle() === 'PENDING_RECONFIRMATION'
        ? 'Awaiting reconfirmation.'
        : 'The registration is no longer confirmed.',
      RECONFIRMATION_EXPIRED: 'The reconfirmation deadline has passed.',
      REGISTRATION_EXPIRED: 'The registration has expired.',
      EVENT_INVALID: this.eventStatus() === 'CANCELLED' ? 'This Event has been cancelled. The ticket is temporarily suspended while the Event remains cancelled.' : 'The Event is no longer available.',
      PERSON_ARCHIVED: 'The Person record is archived.',
      ACCOUNT_INACTIVE: 'The associated account is inactive.',
    };
    if (reason === 'TICKET_NOT_CURRENT') {
      if (ticket?.status === 'REPLACED' || ticket?.replaced_at) return 'This ticket was replaced.';
      if (ticket?.status === 'REVOKED' && this.registrationLifecycle() === 'CANCELLED') return 'The registration was cancelled.';
    }
    return descriptions[reason] ?? 'This ticket is temporarily unavailable.';
  }

  copyReference(ticket: EventTicketReference): void {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(ticket.public_id).then(() => {
      this.copiedReference.set(ticket.public_id);
      this.toast.success('Ticket reference copied');
    }).catch(() => this.copiedReference.set(null));
  }
}
