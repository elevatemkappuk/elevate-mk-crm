import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { EventsService } from '../../core/events/events.service';
import { EventRecord } from '../../core/events/events.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-event-completion-section',
  imports: [CommonModule, ConfirmationDialogComponent, CrmSectionCardComponent],
  templateUrl: './event-completion-section.component.html',
  styleUrl: './event-completion-section.component.css',
})
export class EventCompletionSectionComponent {
  readonly event = input.required<EventRecord>();
  readonly showSection = input(true);
  readonly changed = output<EventRecord>();
  private readonly service = inject(EventsService);
  private readonly access = inject(StaffAccessService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly justification = signal('');
  readonly actualEndAt = signal('');
  readonly canComplete = computed(() => {
    const event = this.event();
    if (!this.access.hasCapability('EVENTS_EDIT') || event.status !== 'SCHEDULED' || event.is_archived) return false;
    return new Date(event.end_at ?? event.start_at).getTime() <= Date.now();
  });
  readonly requiresActualEndAt = computed(() => !this.event().end_at);

  constructor() { effect(() => { this.event(); if (this.event().status !== 'SCHEDULED') this.open.set(false); }); }
  openDialog(): void { if (!this.canComplete()) return; this.error.set(null); this.justification.set(''); this.actualEndAt.set(''); this.open.set(true); }
  closeDialog(): void { if (!this.busy()) this.open.set(false); }
  confirm(): void {
    const reason = this.justification().trim();
    const actualEndAt = this.actualEndAt();
    if (!reason || (this.requiresActualEndAt() && !actualEndAt) || !this.canComplete() || this.busy()) return;
    if (actualEndAt) {
      const parsed = new Date(actualEndAt);
      const start = new Date(this.event().start_at);
      if (Number.isNaN(parsed.getTime()) || parsed <= start || parsed > new Date()) {
        this.error.set('Enter an actual end time after the Event start and no later than now.');
        return;
      }
    }
    this.busy.set(true); this.error.set(null);
    this.service.complete(this.event().id, { confirm_completion: true, justification: reason, actual_end_at: actualEndAt ? new Date(actualEndAt).toISOString() : null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: item => { this.busy.set(false); this.open.set(false); this.toast.success('Event completed', 'Historical Sponsor recognition was captured from the authoritative Event record.'); this.changed.emit(item); }, error: (error: HttpErrorResponse) => { this.busy.set(false); this.error.set(parseApiValidationError(error).summary ?? 'The Event could not be completed.'); } });
  }
}
