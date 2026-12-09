import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ContextualRecognition } from '../../core/sponsors/sponsors.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-event-sponsorship-section',
  imports: [CommonModule, RouterLink, ConfirmationDialogComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './event-sponsorship-section.component.html',
  styleUrl: './event-sponsorship-section.component.css',
})
export class EventSponsorshipSectionComponent {
  readonly eventId = input<number | null>(null);
  readonly eventSeriesId = input<number | null>(null);
  readonly eventUnpublished = input(false);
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
  readonly submissionError = signal<string | null>(null);
  readonly conflict = signal(false);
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
    if (arrangement.scope === 'ORGANIZATION_WIDE') return 'Organisation-wide';
    if (this.eventSeriesId()) return 'Direct Event Series';
    return arrangement.scope === 'EVENT' ? 'Direct Event' : 'Inherited from Event Series';
  }
  isInherited(arrangement: ContextualRecognition['arrangements'][number]): boolean { return !!this.eventId() && arrangement.scope === 'EVENT_SERIES'; }
  initials(displayName: string): string {
    return displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
  }
  recognitionLabel(arrangement: ContextualRecognition['arrangements'][number]): string {
    if (arrangement.excluded) return 'Excluded';
    if (arrangement.suppressed) return 'Hidden';
    return arrangement.publication_authorized ? 'Authorised' : 'Private';
  }
  recognitionTone(arrangement: ContextualRecognition['arrangements'][number]): StatusBadgeTone {
    if (arrangement.excluded || arrangement.suppressed) return 'warning';
    return arrangement.publication_authorized ? 'success' : 'neutral';
  }
  sponsorTypeLabel(sponsor: ContextualRecognition['sponsor']): string {
    return sponsor.sponsor_type === 'ORGANIZATION' ? 'Organisation' : 'Individual';
  }
  arrangementCount(): number { return this.rows().reduce((count, row) => count + row.arrangements.length, 0); }
  openMutation(eventId: number, arrangementId: number, kind: 'exclusion' | 'suppression', restore: boolean): void { if (!this.canManage() || !this.eventId()) return; this.reason.set(''); this.submissionError.set(null); this.conflict.set(false); this.mutation.set({ eventId, arrangementId, kind, restore }); }
  closeMutation(): void { if (!this.busy()) { this.submissionError.set(null); this.conflict.set(false); this.mutation.set(null); } }
  reloadLatest(): void { if (this.busy()) return; this.submissionError.set(null); this.conflict.set(false); this.load(); }
  mutationTitle(): string { const item = this.mutation(); return item?.kind === 'exclusion' ? (item.restore ? 'Restore inherited recognition?' : 'Exclude inherited recognition?') : (item?.restore ? 'Restore recognition?' : 'Hide public recognition?'); }
  mutationMessage(): string {
    const item = this.mutation();
    if (!item) return '';
    if (item.kind === 'suppression') {
      return item.restore
        ? 'Recognition will become eligible again for this Event, subject to arrangement authorisation and Event publication rules.'
        : 'This will hide the Sponsor’s public recognition under this sponsorship arrangement for this Event.\n\nThe sponsorship agreement, financial records and recognition for other Events will remain unchanged.';
    }
    return item.restore
      ? 'This will restore the inherited sponsorship relationship for this Event. Recognition remains subject to arrangement authorisation and Event publication rules.'
      : 'This will exclude the inherited sponsorship relationship from this Event. The underlying Event Series arrangement and other Events will remain unchanged.';
  }
  mutationReasonLabel(): string {
    const item = this.mutation();
    if (!item) return 'Reason';
    if (item.kind === 'suppression') return item.restore ? 'Reason for restoration' : 'Reason for hiding recognition';
    return item.restore ? 'Reason for reinstatement' : 'Reason for exclusion';
  }
  mutationReasonPlaceholder(): string {
    const item = this.mutation();
    if (!item) return 'Enter a reason';
    if (item.kind === 'suppression') return item.restore ? 'Enter the reason for restoring recognition.' : 'Enter the reason for hiding recognition.';
    return item.restore ? 'Enter the reason for reinstating the inherited relationship.' : 'Enter the reason for excluding the inherited relationship.';
  }
  mutationConfirmLabel(): string {
    const item = this.mutation();
    if (!item) return 'Confirm';
    if (item.kind === 'suppression') return item.restore ? 'Restore recognition' : 'Hide recognition';
    return item.restore ? 'Restore inheritance' : 'Exclude inheritance';
  }
  mutationBusyLabel(): string {
    const item = this.mutation();
    if (!item) return 'Working…';
    if (item.kind === 'suppression') return item.restore ? 'Restoring recognition…' : 'Hiding recognition…';
    return item.restore ? 'Restoring inheritance…' : 'Excluding inheritance…';
  }
  mutationIconPath(): string {
    const item = this.mutation();
    if (item?.kind === 'suppression' && !item.restore) return 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm4-8 12 16';
    if (item?.kind === 'suppression') return 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z';
    return item?.restore ? 'm5 12 4 4L19 6' : 'M6 6l12 12M18 6 6 18';
  }
  confirmMutation(): void {
    const item = this.mutation();
    const reason = this.reason().trim();
    const row = item && this.rows().find(value => value.arrangements.some(arrangement => arrangement.id === item.arrangementId));
    const arrangement = row?.arrangements.find(value => value.id === item?.arrangementId);
    if (!item || !arrangement || !reason || this.busy()) return;
    this.busy.set(true);
    this.submissionError.set(null);
    const expectedRevision = item.kind === 'suppression'
      ? (arrangement.suppression_revision ?? arrangement.revision)
      : (arrangement.exclusion_revision ?? arrangement.revision);
    const payload = { expected_revision: expectedRevision, reason };
    try {
      const request = item.kind === 'exclusion'
        ? this.service.setEventRecognitionExclusion(item.eventId, item.arrangementId, payload, item.restore)
        : this.service.setEventRecognitionSuppression(item.eventId, item.arrangementId, payload, item.restore);
      request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
        next: () => {
          this.mutation.set(null);
          this.toast.success(item.kind === 'suppression' ? (item.restore ? 'Recognition restored' : 'Recognition hidden') : 'Recognition inheritance updated');
          this.load();
        },
        error: (error: HttpErrorResponse) => {
          const parsed = parseApiValidationError(error);
          this.submissionError.set(parsed.message);
          this.conflict.set(error.status === 409);
          const action = item.kind === 'suppression'
            ? (item.restore ? 'restore' : 'hide')
            : (item.restore ? 'reinstate' : 'exclude');
          this.toast.error(`Could not ${action} recognition`, parsed.message);
        },
      });
    } catch {
      this.busy.set(false);
      const message = 'The request could not be started. Please try again.';
      this.submissionError.set(message);
      const action = item.kind === 'suppression'
        ? (item.restore ? 'restore' : 'hide')
        : (item.restore ? 'reinstate' : 'exclude');
      this.toast.error(`Could not ${action} recognition`, message);
    }
  }
}
