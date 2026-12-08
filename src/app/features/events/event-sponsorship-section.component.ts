import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ContextualRecognition } from '../../core/sponsors/sponsors.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-event-sponsorship-section',
  imports: [CommonModule, RouterLink, ConfirmationDialogComponent, StateMessageComponent],
  templateUrl: './event-sponsorship-section.component.html',
  styleUrl: './event-sponsorship-section.component.css',
})
export class EventSponsorshipSectionComponent {
  readonly eventId = input<number | null>(null);
  readonly eventSeriesId = input<number | null>(null);
  private readonly service = inject(SponsorsService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly rows = signal<ContextualRecognition[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly mutation = signal<{ eventId: number; arrangementId: number; kind: 'exclusion' | 'suppression'; restore: boolean } | null>(null);
  readonly reason = signal('');
  readonly busy = signal(false);
  readonly canManage = computed(() => this.access.hasCapability('EVENTS_READ') && !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'));
  private requestVersion = 0;
  constructor() {
    effect(() => {
      this.eventId();
      this.eventSeriesId();
      const ready = this.access.status() === 'ready';
      if (!ready) {
        this.requestVersion += 1;
        untracked(() => {
          this.rows.set([]);
          this.loading.set(true);
          this.mutation.set(null);
          this.busy.set(false);
        });
        this.error.set(null);
        return;
      }
      if (!this.access.hasCapability('EVENTS_READ')) {
        this.requestVersion += 1;
        untracked(() => {
          this.rows.set([]);
          this.loading.set(false);
          this.mutation.set(null);
          this.busy.set(false);
        });
        this.error.set(ready ? 'Sponsor recognition is not available for your current Event permissions.' : null);
        return;
      }
      untracked(() => this.load());
    });
  }
  load(): void {
    if (this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) {
      this.rows.set([]); this.loading.set(false); return;
    }
    const version = ++this.requestVersion;
    this.loading.set(true); this.error.set(null);
    const eventId = this.eventId(); const seriesId = this.eventSeriesId();
    const request = eventId ? this.service.eventSponsorships(eventId) : seriesId ? this.service.eventSeriesSponsorships(seriesId) : null;
    if (!request) { this.rows.set([]); this.loading.set(false); return; }
    const current = () => version === this.requestVersion && this.access.status() === 'ready' && this.access.hasCapability('EVENTS_READ');
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: rows => { if (current()) { this.rows.set(rows); this.loading.set(false); } },
      error: (error: HttpErrorResponse) => { if (current()) { this.loading.set(false); this.error.set(error.status === 403 ? 'Sponsor recognition is not available for your current Event permissions.' : parseApiValidationError(error).summary ?? 'Sponsor recognition could not be loaded.'); } },
    });
  }
  provenanceLabel(arrangement: ContextualRecognition['arrangements'][number]): string {
    if (arrangement.scope === 'ORGANIZATION_WIDE') return 'Organisation-wide arrangement · not applied automatically';
    if (this.eventSeriesId()) return 'Direct Event Series arrangement';
    return arrangement.scope === 'EVENT' ? 'Direct Event arrangement' : 'Inherited from Event Series';
  }
  isInherited(arrangement: ContextualRecognition['arrangements'][number]): boolean { return !!this.eventId() && arrangement.scope === 'EVENT_SERIES'; }
  openMutation(eventId: number, arrangementId: number, kind: 'exclusion' | 'suppression', restore: boolean): void { if (!this.canManage() || !this.eventId()) return; this.reason.set(''); this.mutation.set({ eventId, arrangementId, kind, restore }); }
  closeMutation(): void { if (!this.busy()) this.mutation.set(null); }
  mutationTitle(): string { const item = this.mutation(); return item?.kind === 'exclusion' ? (item.restore ? 'Restore inherited recognition?' : 'Exclude inherited recognition?') : (item?.restore ? 'Restore recognition?' : 'Suppress recognition?'); }
  mutationMessage(): string { return 'The underlying sponsorship arrangement remains unchanged. This Event-specific decision is recorded with a justification and current arrangement revision.'; }
  confirmMutation(): void { const item = this.mutation(); const reason = this.reason().trim(); const row = item && this.rows().find(value => value.arrangements.some(arrangement => arrangement.id === item.arrangementId)); const arrangement = row?.arrangements.find(value => value.id === item?.arrangementId); if (!item || !arrangement || !reason || this.busy()) return; this.busy.set(true); const payload = { expected_revision: arrangement.revision, reason }; const request = item.kind === 'exclusion' ? this.service.setEventRecognitionExclusion(item.eventId, item.arrangementId, payload, item.restore) : this.service.setEventRecognitionSuppression(item.eventId, item.arrangementId, payload, item.restore); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.mutation.set(null); this.toast.success('Recognition control updated'); this.load(); }, error: (error: HttpErrorResponse) => { this.busy.set(false); this.toast.error('Recognition control failed', parseApiValidationError(error).summary ?? 'Refresh the Event and try again.'); } }); }
}
