import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventsService } from '../../core/events/events.service';
import { EventParticipationRecord } from '../../core/events/events.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { TicketHistoryComponent } from '../../shared/ui/ticket-history.component';

@Component({ selector: 'app-person-events-section', imports: [CommonModule, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent, TicketHistoryComponent], templateUrl: './person-events-section.component.html', styleUrl: './person-events-section.component.css' })
export class PersonEventsSectionComponent implements OnInit {
  readonly personId = input.required<number>();
  private readonly events = inject(EventsService); private readonly destroyRef = inject(DestroyRef); private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly rows = signal<EventParticipationRecord[]>([]); readonly busyId = signal<number | null>(null);
  ngOnInit(): void { this.load(); }
  load(): void { this.loading.set(true); this.events.personParticipations(this.personId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.rows.set(value.results); this.loading.set(false); }, error: () => { this.error.set('Event participation history could not be loaded.'); this.loading.set(false); } }); }
  canOverride(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_OVERRIDE'); }
  canResend(): boolean { return this.access.hasCapability('EVENTS_TICKET_RESEND'); }
  canReplace(): boolean { return this.access.hasCapability('EVENTS_TICKET_REPLACE'); }
  action(row: EventParticipationRecord, action: string, justification = ''): void { if (this.busyId() !== null) return; this.busyId.set(row.id); this.events.participationAction(row.id, action, justification ? { justification } : {}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.toast.success('Participation updated'); this.busyId.set(null); this.load(); }, error: () => { this.toast.error('The participation action could not be completed.'); this.busyId.set(null); } }); }
  justifiedAction(row: EventParticipationRecord, action: string): void { const reason = window.prompt('Justification:')?.trim(); if (reason) this.action(row, action, reason); }
  label(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Legacy'; }
}
