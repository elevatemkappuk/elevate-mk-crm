import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { parseApiValidationError } from '../../core/http/api-validation';
import { AuthService } from '../../core/auth/auth.service';
import { isCrmAdmin } from '../../core/auth/auth-access';
import { EventsService } from '../../core/events/events.service';
import { EventDirectoryQuery, EventRecord } from '../../core/events/events.types';
import { AttendanceRestriction, AttendanceRestrictionStatus } from '../../core/people/people.types';
import { PeopleService } from '../../core/people/people.service';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-attendance-restrictions-panel',
  imports: [CommonModule, ConfirmationDialogComponent, CrmDrawerComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './attendance-restrictions-panel.component.html',
  styleUrl: './attendance-restrictions-panel.component.css',
})
export class AttendanceRestrictionsPanelComponent {
  readonly personId = input.required<number>();
  readonly contextEventId = input<number | null>(null);
  readonly changed = output<void>();
  readonly auth = inject(AuthService);
  private readonly people = inject(PeopleService);
  private readonly events = inject(EventsService);
  private readonly toast = inject(ToastService);
  readonly canManage = computed(() => isCrmAdmin(this.auth.currentUser()));
  readonly status = signal<AttendanceRestrictionStatus>('active');
  readonly page = signal(1);
  readonly pageSize = 25;
  readonly data = signal<{ count: number; next: string | null; previous: string | null; results: AttendanceRestriction[] } | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly reason = signal('');
  readonly scopeMode = signal<'all' | 'event'>('all');
  readonly eventSearch = signal('');
  readonly eventResults = signal<EventRecord[]>([]);
  readonly eventSearchLoading = signal(false);
  readonly eventSearchCompleted = signal(false);
  readonly eventSearchError = signal<string | null>(null);
  readonly selectedEventId = signal<number | null>(null);
  readonly addOpen = signal(false);
  readonly saving = signal(false);
  readonly removal = signal<AttendanceRestriction | null>(null);
  readonly removalReason = signal('');
  readonly visibleRestrictions = computed(() => this.data()?.results ?? []);
  readonly totalPages = computed(() => Math.max(1, Math.ceil((this.data()?.count ?? 0) / this.pageSize)));
  readonly selectedEvent = computed(() => this.eventResults().find(event => event.id === this.selectedEventId()) ?? null);
  private eventSearchSubscription?: Subscription;
  private eventSearchSequence = 0;

  constructor() { effect(() => { const id = this.personId(); if (id > 0 && this.canManage()) this.load(); }); }

  ngOnDestroy(): void { this.eventSearchSubscription?.unsubscribe(); }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.people.getAttendanceRestrictions(this.personId(), this.status(), this.page(), this.pageSize).subscribe({
      next: value => { this.data.set(value); this.loading.set(false); },
      error: error => { this.error.set(this.messageFor(error, 'Attendance restrictions could not be loaded.')); this.loading.set(false); },
    });
  }

  setStatus(value: AttendanceRestrictionStatus): void { this.status.set(value); this.page.set(1); this.load(); }
  previousPage(): void { if (this.page() > 1) { this.page.update(value => value - 1); this.load(); } }
  nextPage(): void { if (this.data()?.next) { this.page.update(value => value + 1); this.load(); } }
  emptyStateMessage(): string {
    return this.status() === 'active' ? 'No active restrictions.' : this.status() === 'removed' ? 'No removed restrictions.' : 'No restriction history.';
  }

  openAdd(): void {
    if (!this.canManage()) return;
    this.reason.set('');
    this.scopeMode.set(this.contextEventId() === null ? 'all' : 'event');
    this.selectedEventId.set(this.contextEventId());
    this.eventSearch.set('');
    this.eventResults.set([]);
    this.eventSearchCompleted.set(false);
    this.eventSearchError.set(null);
    this.addOpen.set(true);
  }

  closeAdd(): void { if (!this.saving()) this.addOpen.set(false); }

  searchEvents(value: string): void {
    const sequence = ++this.eventSearchSequence;
    this.eventSearchSubscription?.unsubscribe();
    this.eventSearch.set(value);
    this.selectedEventId.set(null);
    const query = value.trim();
    this.eventSearchCompleted.set(false);
    this.eventSearchError.set(null);
    if (!query) { this.eventResults.set([]); this.eventSearchLoading.set(false); return; }
    this.eventSearchLoading.set(true);
    const request: EventDirectoryQuery = {
      q: query, status: '', publication_status: '', format: '', visibility: '', category: null,
      series: null, from_date: '', to_date: '', ordering: 'start_at', page: 1, page_size: 25,
    };
    this.eventSearchSubscription = this.events.list(request).subscribe({
      next: response => { if (sequence !== this.eventSearchSequence) return; this.eventResults.set(response.results); this.eventSearchCompleted.set(true); this.eventSearchLoading.set(false); },
      error: () => { if (sequence !== this.eventSearchSequence) return; this.eventResults.set([]); this.eventSearchCompleted.set(true); this.eventSearchError.set('Events could not be searched right now.'); this.eventSearchLoading.set(false); },
    });
  }

  selectEvent(event: EventRecord): void {
    ++this.eventSearchSequence;
    this.eventSearchSubscription?.unsubscribe();
    this.eventSearchLoading.set(false);
    this.selectedEventId.set(event.id);
  }

  clearEventSelection(): void {
    this.selectedEventId.set(null);
  }

  eventStatusLabel(event: EventRecord): string {
    return event.status === 'CANCELLED' ? 'Cancelled' : event.status === 'COMPLETED' ? 'Completed' : event.publication_status === 'PUBLISHED' ? 'Published' : 'Unpublished';
  }

  create(): void {
    const reason = this.reason().trim();
    const contextEventId = this.contextEventId();
    const eventId = contextEventId ?? (this.scopeMode() === 'event' ? this.selectedEventId() : null);
    if (!this.canManage() || !reason || (this.scopeMode() === 'event' && !eventId) || this.saving()) return;
    this.saving.set(true);
    this.people.createAttendanceRestriction(this.personId(), { event_id: eventId, reason }).subscribe({
      next: () => { this.saving.set(false); this.addOpen.set(false); this.reason.set(''); this.toast.success('Attendance restriction added.'); this.load(); this.changed.emit(); },
      error: error => { this.saving.set(false); this.toast.error(this.messageFor(error, 'Attendance restriction could not be added.')); },
    });
  }

  requestRemoval(item: AttendanceRestriction): void { this.removalReason.set(''); this.removal.set(item); }
  closeRemoval(): void { if (!this.saving()) this.removal.set(null); }
  remove(): void {
    const item = this.removal();
    const reason = this.removalReason().trim();
    if (!item || !reason || this.saving()) return;
    this.saving.set(true);
    this.people.removeAttendanceRestriction(this.personId(), item.id, { reason }).subscribe({
      next: () => { this.saving.set(false); this.removal.set(null); this.toast.success('Attendance restriction removed.'); this.load(); this.changed.emit(); },
      error: error => { this.saving.set(false); this.toast.error(this.messageFor(error, 'Attendance restriction could not be removed.')); },
    });
  }

  scopeLabel(item: AttendanceRestriction): string { return item.event_id === null ? 'All Events' : item.event_name || `Event ${item.event_id}`; }
  actorLabel(actor: AttendanceRestriction['imposed_by']): string { return actor?.name || actor?.email || 'Unavailable'; }
  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && error.status === 403) return 'You need CRM Admin access to manage attendance restrictions.';
    if (error instanceof HttpErrorResponse && error.status === 404) return 'The Person or Event restriction target could not be found.';
    if (error instanceof HttpErrorResponse && error.status === 409) return 'This restriction has changed. Refresh the list and try again.';
    const parsed = parseApiValidationError(error);
    return parsed.summary ?? parsed.message ?? fallback;
  }
}
