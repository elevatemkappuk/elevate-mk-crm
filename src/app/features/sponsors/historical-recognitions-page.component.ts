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
import { ConfirmationContextItem, ConfirmationCompactContext, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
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
  readonly correctionStatus = signal<'PRIVATE' | 'AUTHORISED' | 'WITHDRAWN'>('PRIVATE');
  readonly busy = signal(false);
  readonly logoFailures = signal<Record<number, boolean>>({});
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
      } else if (!this.canManage()) {
        this.action.set(null);
        this.justification.set('');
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
  initials(item: HistoricalRecognition): string {
    const parts = item.historical_display_name.trim().split(/\s+/).filter(Boolean);
    return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.slice(0, 2) || '?').toUpperCase();
  }
  markLogoFailed(item: HistoricalRecognition): void { this.logoFailures.update(value => value[item.id] ? value : { ...value, [item.id]: true }); }
  formatDateTime(value: string | null, timeZone?: string): string {
    if (!value) return 'Not recorded';
    try {
      return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', ...(timeZone ? { timeZone } : {}) }).format(new Date(value));
    } catch {
      return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    }
  }
  formatEventDateTime(value: string, timeZone: string): string { return this.formatDateTime(value, timeZone); }
  timezoneAbbreviation(value: string, timeZone: string): string {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' }).formatToParts(new Date(value));
      return parts.find(part => part.type === 'timeZoneName')?.value ?? timeZone;
    } catch {
      return timeZone;
    }
  }
  eventEndLabel(item: HistoricalRecognition): string { return item.event_end_at ? this.formatDateTime(item.event_end_at, item.event_timezone) : 'Event end not recorded'; }
  recognitionLabel(item: HistoricalRecognition): string { return item.recognition_withdrawn ? 'Withdrawn' : item.public_recognition_authorized ? 'Authorised' : 'Private'; }
  recognitionTone(item: HistoricalRecognition): StatusBadgeTone { return item.recognition_withdrawn ? 'warning' : item.public_recognition_authorized ? 'success' : 'neutral'; }
  contextItems(): readonly ConfirmationContextItem[] {
    const item = this.action()?.item;
    if (!item) return [];
    const eventDate = item.event_end_at ? `${this.formatEventDateTime(item.event_end_at, item.event_timezone)} ${this.timezoneAbbreviation(item.event_end_at, item.event_timezone)}` : 'Event date not recorded';
    return [
      { label: 'Sponsor', value: item.historical_display_name },
      { label: 'Event', value: item.event_name },
      { label: 'Event date', value: eventDate, accessibleValue: item.event_end_at ? `Full Event timezone: ${item.event_timezone}.` : 'Full Event timezone is not recorded.' },
      { label: 'Recognition status', value: this.recognitionLabel(item) },
    ];
  }
  compactContext(): ConfirmationCompactContext | null {
    const item = this.action()?.item;
    if (!item) return null;
    const detail = item.event_end_at ? `${this.formatEventDateTime(item.event_end_at, item.event_timezone)} ${this.timezoneAbbreviation(item.event_end_at, item.event_timezone)}` : 'Event end not recorded';
    return { primary: item.historical_display_name, secondary: item.event_name, detail, status: this.recognitionLabel(item), statusTone: this.recognitionTone(item), accessibleDetail: `Event timezone: ${item.event_timezone}.` };
  }
  openAction(item: HistoricalRecognition, kind: RecognitionAction): void { if (!this.canManage() || (kind === 'correct' && !this.canAdmin())) return; this.justification.set(''); this.correctionStatus.set(item.recognition_withdrawn ? 'WITHDRAWN' : item.public_recognition_authorized ? 'AUTHORISED' : 'PRIVATE'); this.action.set({ item, kind }); }
  closeAction(): void { if (!this.busy()) this.action.set(null); }
  title(): string { const kind = this.action()?.kind; return kind === 'retrospective' ? 'Authorise historical recognition?' : kind === 'withdraw' ? 'Withdraw historical recognition?' : 'Correct historical recognition?'; }
  message(): string {
    const kind = this.action()?.kind;
    if (kind === 'withdraw') return "This will remove the Sponsor's public recognition for this completed Event.\n\nThe historical sponsorship record, preserved branding, financial information and recognition for other Events will remain unchanged.";
    if (kind === 'retrospective') return 'This will authorise public recognition for this completed Event using the preserved historical record.\n\nPublic recognition remains subject to Event publication and eligibility requirements. The historical Sponsor name, branding and source agreements will remain unchanged.';
    return 'Correct inaccurate historical recognition information. The original record and the reason for your correction will be retained in the activity history.';
  }
  correctionOptions(): readonly { value: string; label: string }[] {
    const current = this.action()?.item;
    if (!current || !current.available_actions.includes('correct')) return [];
    const currentStatus = this.currentCorrectionStatus(current);
    const permitted = currentStatus === 'AUTHORISED' || currentStatus === 'WITHDRAWN' ? ['PRIVATE'] : [];
    return [
      { value: 'PRIVATE', label: 'Private' },
      { value: 'AUTHORISED', label: 'Authorised' },
      { value: 'WITHDRAWN', label: 'Withdrawn' },
    ].filter(option => permitted.includes(option.value));
  }
  currentCorrectionStatus(item: HistoricalRecognition): 'PRIVATE' | 'AUTHORISED' | 'WITHDRAWN' { return item.recognition_withdrawn ? 'WITHDRAWN' : item.public_recognition_authorized ? 'AUTHORISED' : 'PRIVATE'; }
  correctionStatusPermitted(): boolean { return this.correctionOptions().some(option => option.value === this.correctionStatus()); }
  setCorrectionStatus(value: string): void { if (value === 'PRIVATE' || value === 'AUTHORISED' || value === 'WITHDRAWN') this.correctionStatus.set(value); }
  confirm(): void {
    const current = this.action();
    const reason = this.justification().trim();
    if (!current || !reason || this.busy() || !this.canManage() || (current.kind === 'correct' && (!this.canAdmin() || !this.correctionStatusPermitted()))) return;
    this.busy.set(true);
    const { item, kind } = current;
    const nextStatus = this.correctionStatus();
    const currentStatus = this.currentCorrectionStatus(item);
    if (kind === 'correct' && nextStatus === currentStatus) { this.busy.set(false); return; }
    const payload = kind === 'correct'
      ? { expected_revision: item.revision, justification: reason, public_recognition_authorized: nextStatus === 'AUTHORISED', recognition_withdrawn: nextStatus === 'WITHDRAWN' }
      : { expected_revision: item.revision, justification: reason };
    const request = kind === 'correct' ? this.service.correctHistoricalRecognition(item.id, payload) : this.service.authorizeHistoricalRecognition(item.id, payload, kind === 'withdraw');
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busy.set(false);
        this.action.set(null);
        const actionLabel = kind === 'withdraw' ? 'withdrawn' : kind === 'retrospective' ? 'authorised' : 'corrected';
        this.toast.success(`Historical recognition ${actionLabel}`);
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        const actionLabel = kind === 'withdraw' ? 'withdraw' : kind === 'retrospective' ? 'authorise' : 'correct';
        this.toast.error(`Could not ${actionLabel} historical recognition`, parseApiValidationError(error).summary ?? 'Refresh the record and try again.');
      },
    });
  }
}
