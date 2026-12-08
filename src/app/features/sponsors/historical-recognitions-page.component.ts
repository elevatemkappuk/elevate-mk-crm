import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { HistoricalRecognition, PaginatedResponse } from '../../core/sponsors/sponsors.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';

type RecognitionAction = 'retrospective' | 'withdraw' | 'correct';

@Component({
  selector: 'app-historical-recognitions-page',
  imports: [CommonModule, RouterLink, ConfirmationDialogComponent, StatusBadgeComponent, StateMessageComponent],
  templateUrl: './historical-recognitions-page.component.html',
  styleUrl: './historical-recognitions-page.component.css',
})
export class HistoricalRecognitionsPageComponent {
  private readonly service = inject(SponsorsService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly response = signal<PaginatedResponse<HistoricalRecognition> | null>(null);
  readonly page = signal(1);
  readonly pageSize = 25;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly action = signal<{ item: HistoricalRecognition; kind: RecognitionAction } | null>(null);
  readonly justification = signal('');
  readonly correctionAuthorized = signal(false);
  readonly correctionWithdrawn = signal(false);
  readonly busy = signal(false);
  readonly canManage = computed(() => this.access.hasCapability('EVENTS_READ') && !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'));
  readonly canAdmin = computed(() => this.auth.currentUser()?.staff_roles.includes('CRM_ADMIN') ?? false);
  private requestVersion = 0;
  private accessRecoveryPending = false;
  private accessLoadInitialized = false;

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      const allowed = ready && this.access.hasCapability('EVENTS_READ');
      if (!allowed) {
        this.accessRecoveryPending = true;
        this.accessLoadInitialized = false;
        this.requestVersion += 1;
        this.response.set(null);
        this.loading.set(false);
        this.action.set(null);
        this.error.set(ready ? 'You do not have permission to view historical recognition.' : null);
      } else if (!this.canAdmin() && this.action()?.kind === 'correct') {
        this.action.set(null);
        this.justification.set('');
      } else if (!this.accessLoadInitialized || this.accessRecoveryPending) {
        this.accessLoadInitialized = true;
        this.accessRecoveryPending = false;
        untracked(() => this.load());
      }
    });
    // Access may already be ready when this lazy route is created. The guard
    // prevents the reactive effect from issuing a duplicate request.
    untracked(() => this.load());
  }
  load(page = this.page()): void {
    if (this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) {
      this.response.set(null); this.loading.set(false); return;
    }
    this.page.set(Math.max(1, page));
    this.accessLoadInitialized = true;
    const version = ++this.requestVersion;
    this.loading.set(true); this.error.set(null);
    const current = () => version === this.requestVersion && this.access.status() === 'ready' && this.access.hasCapability('EVENTS_READ');
    this.service.historicalRecognitions(undefined, undefined, this.page(), this.pageSize).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { if (current()) { this.response.set(response); this.loading.set(false); } },
      error: (error: HttpErrorResponse) => { if (current()) { this.loading.set(false); this.error.set(error.status === 403 ? 'You do not have permission to view historical recognition.' : parseApiValidationError(error).summary ?? 'Historical recognition could not be loaded.'); } },
    });
  }
  totalPages(): number { const count = this.response()?.count ?? 0; return Math.max(1, Math.ceil(count / this.pageSize)); }
  goToPage(page: number): void { if (page < 1 || page > this.totalPages() || this.loading()) return; this.load(page); }
  formatDate(value: string): string { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)); }
  formatDateTime(value: string): string { return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
  recognitionLabel(item: HistoricalRecognition): string { return item.recognition_withdrawn ? 'Withdrawn' : item.public_recognition_authorized ? 'Authorised' : 'Not authorised'; }
  recognitionTone(item: HistoricalRecognition): StatusBadgeTone { return item.recognition_withdrawn ? 'archived' : item.public_recognition_authorized ? 'success' : 'warning'; }
  openAction(item: HistoricalRecognition, kind: RecognitionAction): void { if (!this.canManage() || (kind === 'correct' && !this.canAdmin())) return; this.justification.set(''); this.correctionAuthorized.set(item.public_recognition_authorized); this.correctionWithdrawn.set(item.recognition_withdrawn); this.action.set({ item, kind }); }
  closeAction(): void { if (!this.busy()) this.action.set(null); }
  title(): string { const kind = this.action()?.kind; return kind === 'retrospective' ? 'Authorize retrospective recognition?' : kind === 'withdraw' ? 'Withdraw historical recognition?' : 'Correct historical recognition?'; }
  message(): string { return 'This action is recorded against the preserved historical recognition record and requires a current revision and written justification.'; }
  confirm(): void { const current = this.action(); const reason = this.justification().trim(); if (!current || !reason || this.busy() || !this.canManage() || (current.kind === 'correct' && !this.canAdmin())) return; this.busy.set(true); const { item, kind } = current; const payload = kind === 'correct' ? { expected_revision: item.revision, justification: reason, public_recognition_authorized: this.correctionAuthorized(), recognition_withdrawn: this.correctionWithdrawn() } : { expected_revision: item.revision, justification: reason }; const request = kind === 'correct' ? this.service.correctHistoricalRecognition(item.id, payload) : this.service.authorizeHistoricalRecognition(item.id, payload, kind === 'withdraw'); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.action.set(null); this.toast.success('Historical recognition updated'); this.load(); }, error: (error: HttpErrorResponse) => { this.busy.set(false); this.toast.error('Historical recognition update failed', parseApiValidationError(error).summary ?? 'Refresh the record and try again.'); } }); }
}
