import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { EventsService } from '../../core/events/events.service';
import { EventRecord } from '../../core/events/events.types';
import { ConfirmationContextItem, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { ToastService } from '../../shared/ui/toast.service';

export function localDateTimeInZone(date: string, time: string, timezone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || !timeMatch) return null;
  const target = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: Number(timeMatch[1]), minute: Number(timeMatch[2]) };
  if (target.hour > 23 || target.minute > 59) return null;
  const calendarDate = new Date(Date.UTC(target.year, target.month - 1, target.day));
  if (calendarDate.getUTCFullYear() !== target.year || calendarDate.getUTCMonth() !== target.month - 1 || calendarDate.getUTCDate() !== target.day) return null;
  const naiveUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute);
  let candidate = new Date(naiveUtc);
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(candidate).filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)])) as Record<string, number>;
      const displayedUtc = Date.UTC(parts['year'], parts['month'] - 1, parts['day'], parts['hour'], parts['minute']);
      const difference = naiveUtc - displayedUtc;
      if (difference === 0) return candidate;
      candidate = new Date(candidate.getTime() + difference);
    }
    return null;
  } catch { return null; }
}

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
  readonly actualEndDate = signal('');
  readonly actualEndTime = signal('');
  readonly canComplete = computed(() => {
    const event = this.event();
    if (!this.access.hasCapability('EVENTS_EDIT') || event.status !== 'SCHEDULED' || event.is_archived) return false;
    return new Date(event.end_at ?? event.start_at).getTime() <= Date.now();
  });
  readonly requiresActualEndAt = computed(() => !this.event().end_at);

  constructor() { effect(() => { this.event(); if (this.event().status !== 'SCHEDULED') this.open.set(false); }); }
  readonly completionContext = computed<readonly ConfirmationContextItem[]>(() => {
    const event = this.event();
    return [
      { label: 'Event', value: event.name },
      { label: 'Scheduled start', value: this.formatDateTime(event.start_at, event.timezone) },
      { label: 'Timezone', value: event.timezone },
    ];
  });
  openDialog(): void { if (!this.canComplete()) return; this.error.set(null); this.justification.set(''); this.actualEndDate.set(''); this.actualEndTime.set(''); this.open.set(true); }
  closeDialog(): void { if (!this.busy()) this.open.set(false); }
  confirm(): void {
    const reason = this.justification().trim();
    const date = this.actualEndDate();
    const time = this.actualEndTime();
    if (!reason || (this.requiresActualEndAt() && (!date || !time)) || !this.canComplete() || this.busy()) return;
    const parsed = date && time ? localDateTimeInZone(date, time, this.event().timezone) : null;
    if (date || time) {
      const start = new Date(this.event().start_at);
      if (!parsed || parsed <= start || parsed > new Date()) {
        this.error.set('Enter an actual end time after the Event start and no later than now.');
        return;
      }
    }
    this.busy.set(true); this.error.set(null);
    this.service.complete(this.event().id, { confirm_completion: true, justification: reason, actual_end_at: parsed ? parsed.toISOString() : null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: item => { this.busy.set(false); this.open.set(false); this.toast.success('Event completed', 'Historical Sponsor recognition was captured from the authoritative Event record.'); this.changed.emit(item); }, error: (error: HttpErrorResponse) => { this.busy.set(false); this.error.set(parseApiValidationError(error).summary ?? 'The Event could not be completed.'); } });
  }

  private formatDateTime(value: string, timezone: string): string {
    try { return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(value)); }
    catch { return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
  }

}
