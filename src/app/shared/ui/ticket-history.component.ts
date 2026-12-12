import { CommonModule } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { EventTicketReference } from '../../core/events/events.types';
import { StatusBadgeComponent, StatusBadgeTone } from './status-badge.component';

@Component({
  selector: 'app-ticket-history',
  imports: [CommonModule, StatusBadgeComponent],
  templateUrl: './ticket-history.component.html',
  styleUrl: './ticket-history.component.css',
})
export class TicketHistoryComponent {
  readonly current = input<EventTicketReference | null>(null);
  readonly history = input<EventTicketReference[]>([]);
  readonly copiedReference = signal<string | null>(null);

  previousTickets(): EventTicketReference[] {
    const currentId = this.current()?.public_id;
    return this.history()
      .filter(ticket => ticket.public_id !== currentId && !ticket.is_current)
      .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime());
  }

  statusLabel(ticket: EventTicketReference): string {
    if (ticket.status === 'REVOKED' || !!ticket.revoked_at) return 'Invalidated';
    if (ticket.effective_valid) return 'Valid';
    return 'Suspended';
  }

  statusTone(ticket: EventTicketReference): StatusBadgeTone {
    if (this.statusLabel(ticket) === 'Invalidated') return 'error';
    if (this.statusLabel(ticket) === 'Valid') return 'success';
    return 'warning';
  }

  copyReference(ticket: EventTicketReference): void {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(ticket.public_id).then(() => this.copiedReference.set(ticket.public_id)).catch(() => this.copiedReference.set(null));
  }
}
