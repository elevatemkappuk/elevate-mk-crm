import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { parseApiValidationError } from '../../core/http/api-validation';
import { AuthService } from '../../core/auth/auth.service';
import { isCrmAdmin } from '../../core/auth/auth-access';
import { AttendanceRestriction, AttendanceRestrictionStatus } from '../../core/people/people.types';
import { PeopleService } from '../../core/people/people.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-attendance-restrictions-panel',
  imports: [CommonModule, ConfirmationDialogComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './attendance-restrictions-panel.component.html',
  styleUrl: './attendance-restrictions-panel.component.css',
})
export class AttendanceRestrictionsPanelComponent {
  readonly personId = input.required<number>();
  readonly contextEventId = input<number | null>(null);
  readonly auth = inject(AuthService);
  private readonly people = inject(PeopleService);
  private readonly toast = inject(ToastService);
  readonly canManage = computed(() => isCrmAdmin(this.auth.currentUser()));
  readonly status = signal<AttendanceRestrictionStatus>('active');
  readonly page = signal(1);
  readonly pageSize = 25;
  readonly data = signal<{ count: number; next: string | null; previous: string | null; results: AttendanceRestriction[] } | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly reason = signal('');
  readonly scopeEventId = signal('');
  readonly saving = signal(false);
  readonly removal = signal<AttendanceRestriction | null>(null);
  readonly removalReason = signal('');
  readonly visibleRestrictions = computed(() => this.data()?.results ?? []);

  constructor() { effect(() => { const id = this.personId(); if (id > 0 && this.canManage()) this.load(); }); }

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

  create(): void {
    const reason = this.reason().trim();
    const contextEventId = this.contextEventId();
    const rawEventId = contextEventId === null ? this.scopeEventId().trim() : String(contextEventId);
    const eventId = rawEventId ? Number(rawEventId) : null;
    if (!this.canManage() || !reason || (rawEventId && (!Number.isInteger(eventId) || eventId! <= 0)) || this.saving()) return;
    this.saving.set(true);
    this.people.createAttendanceRestriction(this.personId(), { event_id: eventId, reason }).subscribe({
      next: () => { this.saving.set(false); this.reason.set(''); if (contextEventId === null) this.scopeEventId.set(''); this.toast.success('Attendance restriction added.'); this.load(); },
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
      next: () => { this.saving.set(false); this.removal.set(null); this.toast.success('Attendance restriction removed.'); this.load(); },
      error: error => { this.saving.set(false); this.toast.error(this.messageFor(error, 'Attendance restriction could not be removed.')); },
    });
  }

  scopeLabel(item: AttendanceRestriction): string { return item.event_id === null ? 'All Events' : `Event ${item.event_id}`; }
  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && error.status === 403) return 'You need CRM Admin access to manage attendance restrictions.';
    if (error instanceof HttpErrorResponse && error.status === 404) return 'The Person or Event restriction target could not be found.';
    if (error instanceof HttpErrorResponse && error.status === 409) return 'This restriction has changed. Refresh the list and try again.';
    const parsed = parseApiValidationError(error);
    return parsed.summary ?? parsed.message ?? fallback;
  }
}
