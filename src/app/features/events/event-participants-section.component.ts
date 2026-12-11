import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventParticipantsResponse, EventParticipationRecord, EventRegistrationConfig } from '../../core/events/events.types';
import { EventsService } from '../../core/events/events.service';
import { PeopleService } from '../../core/people/people.service';
import { PersonDirectoryItem } from '../../core/people/people.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { ActivatedRoute } from '@angular/router';
import { RouterLink } from '@angular/router';
import { TicketHistoryComponent } from '../../shared/ui/ticket-history.component';

@Component({
  selector: 'app-event-participants-section',
  imports: [CommonModule, RouterLink, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent, TicketHistoryComponent],
  templateUrl: './event-participants-section.component.html',
  styleUrl: './event-participants-section.component.css',
})
export class EventParticipantsSectionComponent {
  readonly eventId = input<number | null>(null);
  private readonly route = inject(ActivatedRoute);
  readonly resolvedEventId = computed(() => this.eventId() ?? Number(this.route.snapshot.paramMap.get('id')));
  readonly active = signal(this.route.snapshot.queryParamMap.get('tab') === 'participants');
  private readonly service = inject(EventsService);
  private readonly people = inject(PeopleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly response = signal<EventParticipantsResponse | null>(null);
  readonly query = signal('');
  readonly busyId = signal<number | null>(null);
  readonly config = signal<EventRegistrationConfig | null>(null);
  readonly configLoading = signal(true);
  readonly configSaving = signal(false);
  readonly configError = signal<string | null>(null);
  readonly personQuery = signal('');
  readonly personResults = signal<PersonDirectoryItem[]>([]);
  readonly selectedPerson = signal<PersonDirectoryItem | null>(null);
  readonly addJustification = signal('');
  readonly addError = signal<string | null>(null);
  readonly addBusy = signal(false);
  readonly overrideSaving = signal(false);
  readonly overrideError = signal<string | null>(null);

  constructor() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const active = params.get('tab') === 'participants'; this.active.set(active); const returnedPersonId = Number(params.get('person_id')); if (active && returnedPersonId > 0) { this.people.getPerson(returnedPersonId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: person => this.selectedPerson.set(person as unknown as PersonDirectoryItem) }); } if (active && !this.response()) { this.load(); this.loadConfig(); } }); if (this.active()) { this.load(); this.loadConfig(); } }
  loadConfig(): void {
    this.configLoading.set(true);
    this.service.getRegistration(this.resolvedEventId()).subscribe({ next: value => { this.config.set(value.config); this.configLoading.set(false); }, error: () => { this.configError.set('Registration settings could not be loaded.'); this.configLoading.set(false); } });
  }
  saveConfig(values: Partial<EventRegistrationConfig>): void {
    const current = this.config();
    this.configSaving.set(true); this.configError.set(null);
    this.service.updateRegistration(this.resolvedEventId(), { ...values, expected_revision: current?.revision }).subscribe({ next: value => { this.config.set(value.config); this.configSaving.set(false); this.toast.success('Registration settings saved'); }, error: error => { this.configError.set(error?.error?.detail || 'Registration settings could not be saved. Refresh and retry.'); this.configSaving.set(false); } });
  }
  overrideRestriction(field: 'registration_open_at' | 'registration_close_at' | 'cancellation_deadline' | 'is_paused', value: string | boolean | null): void {
    if (!this.canOverride() || this.overrideSaving()) return;
    const nextValue = field === 'is_paused' ? value : window.prompt(`New value for ${field.replaceAll('_', ' ')} (ISO date/time, or blank to clear):`, typeof value === 'string' ? value : '') ?? null;
    if (field !== 'is_paused' && typeof nextValue === 'string' && nextValue.trim() === '') return;
    const justification = window.prompt('Confirm the registration restriction override and enter a bounded justification:')?.trim();
    if (!justification || justification.length > 4000 || !window.confirm(`Override ${field.replaceAll('_', ' ')} for this Event?`)) return;
    this.overrideSaving.set(true); this.overrideError.set(null);
    this.service.overrideRegistration(this.resolvedEventId(), { [field]: nextValue, expected_revision: this.config()?.revision, justification }).subscribe({ next: response => { this.config.set(response.config); this.overrideSaving.set(false); this.toast.success('Registration restriction override saved'); }, error: error => { this.overrideError.set(error?.error?.detail || 'The restriction override could not be saved. Refresh and retry.'); this.overrideSaving.set(false); } });
  }
  searchPeople(value: string): void { this.personQuery.set(value); if (value.trim().length < 2) { this.personResults.set([]); return; } this.people.searchPeople(value).subscribe({ next: response => this.personResults.set(response.results), error: () => this.personResults.set([]) }); }
  addParticipant(): void {
    const person = this.selectedPerson(); const justification = this.addJustification().trim();
    if (!person || !justification || this.addBusy()) return;
    this.addBusy.set(true); this.addError.set(null);
    this.service.addStaffParticipant(this.resolvedEventId(), { person_id: person.id, justification }).subscribe({ next: () => { this.toast.success('Participant registered'); this.addBusy.set(false); this.selectedPerson.set(null); this.personQuery.set(''); this.addJustification.set(''); this.load(); }, error: error => { this.addError.set(error?.error?.detail || error?.error?.registration || 'Participant could not be registered.'); this.addBusy.set(false); } });
  }
  rejoin(item: EventParticipationRecord): void { const justification = window.prompt('Justification for rejoining this participant:')?.trim(); if (!justification || this.addBusy()) return; this.addBusy.set(true); this.service.addStaffParticipant(this.resolvedEventId(), { person_id: item.person.id, justification }).subscribe({ next: () => { this.toast.success('Participant rejoined'); this.addBusy.set(false); this.load(); }, error: error => { this.addError.set(error?.error?.detail || 'Participant could not rejoin.'); this.addBusy.set(false); } }); }
  justifiedAction(item: EventParticipationRecord, action: string): void { const justification = window.prompt('Justification:')?.trim(); if (justification) { this.busyId.set(item.id); this.service.participationAction(item.id, action, { justification }).subscribe({ next: () => { this.toast.success('Participation updated'); this.busyId.set(null); this.load(); }, error: () => { this.toast.error('The action could not be completed.'); this.busyId.set(null); } }); } }
  resend(item: EventParticipationRecord): void { this.busyId.set(item.id); this.service.participationAction(item.id, 'resend-ticket').subscribe({ next: () => { this.toast.success('Ticket resend queued'); this.busyId.set(null); }, error: () => { this.toast.error('Ticket resend could not be queued.'); this.busyId.set(null); } }); }
  load(): void {
    this.loading.set(true); this.error.set(null);
    this.service.participants(this.resolvedEventId(), { q: this.query() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.response.set(value); this.loading.set(false); },
      error: () => { this.error.set('Participants could not be loaded.'); this.loading.set(false); },
    });
  }
  search(value: string): void { this.query.set(value); this.load(); }
  canManage(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_MANAGE'); }
  canOverride(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_OVERRIDE'); }
  cancel(item: EventParticipationRecord): void {
    if (!this.canOverride() || this.busyId() !== null) return;
    const justification = window.prompt('Justification for cancelling this participation:')?.trim();
    if (!justification) return;
    this.busyId.set(item.id);
    this.service.participationAction(item.id, 'cancel', { justification }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.toast.success('Participation cancelled'); this.busyId.set(null); this.load(); }, error: () => { this.toast.error('Participation could not be cancelled.'); this.busyId.set(null); } });
  }
  lifecycleLabel(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Legacy'; }
}
