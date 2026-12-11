import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';
import { EventTicketReference } from '../../core/events/events.types';

@Component({
  selector: 'app-ticket-history',
  imports: [CommonModule],
  templateUrl: './ticket-history.component.html',
  styleUrl: './ticket-history.component.css',
})
export class TicketHistoryComponent {
  readonly current = input<EventTicketReference | null>(null);
  readonly history = input<EventTicketReference[]>([]);
}
