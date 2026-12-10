import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { applyApiValidationErrors, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';
import { downloadProtectedMedia } from '../../core/media/download-protected-media';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { ArrangementActivityEvent, ArrangementChild, ArrangementChildKind, ArrangementDocument, ArrangementRecognitionAction, ArrangementStatus, SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ConfirmationCompactContext, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { MediaFilePickerComponent } from '../../shared/ui/media-file-picker.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { DocumentPreviewComponent, DocumentPreviewLoader } from '../../shared/ui/document-preview.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmDatePickerComponent } from '../../shared/ui/crm-date-picker.component';
import { CrmCurrencyInputComponent } from '../../shared/ui/crm-currency-input.component';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatGbp } from '../../shared/ui/crm-currency-format';
import { arrangementActivityTimeline } from './arrangement-activity-presentation';
import { arrangementReturnQueryParams, ArrangementReturnContext, readArrangementReturnContext } from './arrangement-navigation-context';
import { CrmActionMenuDirective } from '../../shared/ui/crm-action-menu.directive';

type Action = 'confirm' | 'terminate' | 'cancel';

@Component({
  selector: 'app-sponsorship-arrangement-detail-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ConfirmationDialogComponent, MediaFilePickerComponent, StatusBadgeComponent, DocumentPreviewComponent, CrmDrawerComponent, CrmDatePickerComponent, CrmCurrencyInputComponent, AuditTimelineComponent, CrmActionMenuDirective],
  templateUrl: './sponsorship-arrangement-detail-page.component.html',
  styleUrl: './sponsorship-arrangement-detail-page.component.css',
})
export class SponsorshipArrangementDetailPageComponent {
  private readonly service = inject(SponsorsService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly media = inject(ProtectedMediaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  id = Number(this.route.snapshot.paramMap.get('id'));
  returnContext: ArrangementReturnContext | null = readArrangementReturnContext(this.route.snapshot.queryParamMap);
  readonly item = signal<SponsorshipArrangement | null>(null);
  readonly contributions = signal<ArrangementChild[]>([]);
  readonly commitments = signal<ArrangementChild[]>([]);
  readonly documents = signal<ArrangementDocument[]>([]);
  readonly activity = signal<ArrangementActivityEvent[]>([]);
  readonly activityLoading = signal(false);
  readonly activityLoaded = signal(false);
  readonly activityError = signal<string | null>(null);
  readonly loading = signal(true);
  readonly childrenLoading = signal(true);
  readonly documentsLoading = signal(true);
  readonly error = signal<string | null>(null);
  readonly documentsError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly action = signal<Action | null>(null);
  readonly actionReason = signal('');
  readonly publicRecognitionAction = signal<ArrangementRecognitionAction | null>(null);
  readonly publicRecognitionJustification = signal('');
  readonly selectedDocument = signal<File | null>(null);
  readonly documentToRemove = signal<ArrangementDocument | null>(null);
  readonly documentEditor = signal<ArrangementDocument | null>(null);
  readonly replacementDocument = signal<File | null>(null);
  readonly documentName = signal('');
  readonly previewDocument = signal<ArrangementDocument | null>(null);
  readonly childDrawer = signal<ArrangementChildKind | null>(null);
  readonly editingChild = signal<ArrangementChild | null>(null);
  readonly documentUploadOpen = signal(false);
  readonly amendOpen = signal(false);
  readonly renewOpen = signal(false);
  readonly activityTimeline = computed<AuditTimelineEvent[]>(() => this.activity().map(arrangementActivityTimeline));
  private requestVersion = 0;
  private accessEpoch = 0;
  private managementRecoveryPending = false;
  readonly canManage = computed(() => this.access.hasCapability('EVENTS_READ') && !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'));
  readonly canEditDraft = computed(() => this.canManage() && this.item()?.status === 'DRAFT');
  readonly canEditDocuments = computed(() => {
    const item = this.item();
    return this.canManage() && !!item && !item.sponsor.is_archived && !['ENDED', 'TERMINATED', 'CANCELLED'].includes(item.effective_status);
  });
  readonly childForm = this.fb.nonNullable.group({ description: ['', Validators.required], estimated_value_gbp: [''], target_date: [''], status: ['AGREED' as ArrangementChild['status']] });
  readonly amendForm = this.fb.nonNullable.group({ agreement_summary: [''], agreed_amount: [''], received_amount: [''], payment_due_date: [''], start_date: [''], end_date: [''], contribution_type: ['NON_FINANCIAL' as SponsorshipArrangement['contribution_type']], reason: ['', [Validators.required, Validators.pattern(/\S/)]] });
  readonly renewForm = this.fb.nonNullable.group({ agreement_summary: [''], agreement_date: [''], agreed_amount: [''], payment_due_date: [''], start_date: [''], end_date: [''], contribution_type: ['NON_FINANCIAL' as SponsorshipArrangement['contribution_type']], reason: ['', [Validators.required, Validators.pattern(/\S/)]] });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const nextId = Number(params.get('id'));
      if (!Number.isInteger(nextId) || nextId === this.id) return;
      this.id = nextId;
      this.resetForArrangementChange();
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.returnContext = readArrangementReturnContext(params);
    });
    effect(() => {
      const ready = this.access.status() === 'ready';
      const allowed = ready && this.access.hasCapability('EVENTS_READ');
      if (!allowed) {
        this.accessEpoch += 1; this.requestVersion += 1; this.item.set(null);
        this.contributions.set([]); this.commitments.set([]); this.documents.set([]);
        this.activity.set([]); this.activityLoaded.set(false); this.activityError.set(null);
        this.previewDocument.set(null); this.documentEditor.set(null); this.documentToRemove.set(null);
        this.publicRecognitionAction.set(null); this.publicRecognitionJustification.set('');
        this.saving.set(false); this.loading.set(false); this.error.set(ready ? 'You do not have permission to view this arrangement.' : null);
      } else if (!this.item()) {
        untracked(() => this.load());
      }
    });
    effect(() => {
      const managementAllowed = this.canManage();
      if (!managementAllowed) {
        this.managementRecoveryPending = true;
        this.documents.set([]); this.documentsError.set(null);
        this.previewDocument.set(null); this.documentEditor.set(null); this.documentToRemove.set(null);
        this.publicRecognitionAction.set(null); this.publicRecognitionJustification.set('');
        this.saving.set(false);
      } else if (this.managementRecoveryPending && this.item()) {
        this.managementRecoveryPending = false;
        untracked(() => this.loadDocuments());
      }
    });
  }

  private resetForArrangementChange(): void {
    this.requestVersion += 1;
    this.item.set(null);
    this.contributions.set([]);
    this.commitments.set([]);
    this.documents.set([]);
    this.activity.set([]);
    this.activityLoaded.set(false);
    this.activityError.set(null);
    this.loading.set(true);
    this.childrenLoading.set(true);
    this.documentsLoading.set(true);
    this.documentsError.set(null);
    this.error.set(null);
    this.action.set(null);
    this.publicRecognitionAction.set(null);
    this.publicRecognitionJustification.set('');
    this.previewDocument.set(null);
    this.documentEditor.set(null);
    this.documentToRemove.set(null);
    this.amendOpen.set(false);
    this.renewOpen.set(false);
  }

  backLink(): string[] {
    const context = this.returnContext;
    if (context?.kind === 'event-sponsorships') return ['/events', String(context.eventId)];
    if (context?.kind === 'event-series-sponsorships') return ['/event-series', String(context.seriesId)];
    if (context?.kind === 'sponsor') return ['/sponsors', String(context.sponsorId)];
    return ['/sponsorship-arrangements'];
  }
  backQueryParams(): Record<string, unknown> {
    const context = this.returnContext;
    if (context?.kind === 'event-sponsorships') {
      return { tab: 'sponsorships', ...(context.parentSeriesId ? { return_context: 'event-series-occurrences', return_series_id: context.parentSeriesId } : {}) };
    }
    if (context?.kind === 'event-series-sponsorships') return { tab: 'sponsorships' };
    if (context?.kind === 'sponsor') return { tab: 'arrangements' };
    return {};
  }
  backLabel(): string {
    const context = this.returnContext;
    if (context?.kind === 'event-sponsorships') return 'Back to event sponsorships';
    if (context?.kind === 'event-series-sponsorships') return 'Back to series sponsorships';
    if (context?.kind === 'sponsor') return 'Back to sponsor';
    return 'Back to agreements';
  }
  returnQueryParams(): Record<string, unknown> { return arrangementReturnQueryParams(this.returnContext); }
  openRelatedArrangement(id: number): void { void this.router.navigate(['/sponsorship-arrangements', id], { queryParams: this.returnQueryParams() }); }

  load(): void {
    if (!this.access.hasCapability('EVENTS_READ')) return;
    const version = ++this.requestVersion; const epoch = this.accessEpoch; this.loading.set(true); this.error.set(null);
    this.service.arrangement(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { if (!this.current(version, epoch)) return; this.item.set(item); this.loading.set(false); this.amendForm.patchValue({ agreement_summary: item.agreement_summary, agreed_amount: item.agreed_amount ?? '', received_amount: item.received_amount, payment_due_date: item.payment_due_date ?? '', start_date: item.start_date ?? '', end_date: item.end_date ?? '', contribution_type: item.contribution_type }); this.loadChildren(version, epoch); this.loadDocuments(version, epoch); if (this.activityLoaded()) this.loadActivity(); },
      error: (error: HttpErrorResponse) => { if (!this.current(version, epoch)) return; this.loading.set(false); this.error.set(error.status === 404 ? 'This agreement could not be found.' : parseApiValidationError(error).summary ?? 'The agreement could not be loaded.'); },
    });
  }

  loadActivity(page = 1): void {
    if (!this.access.hasCapability('EVENTS_READ')) return;
    const version = this.requestVersion; const epoch = this.accessEpoch;
    this.activityLoading.set(true); this.activityError.set(null);
    this.service.arrangementActivity(this.id, page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { if (!this.current(version, epoch)) return; this.activity.set(response.results); this.activityLoaded.set(true); this.activityLoading.set(false); },
      error: () => { if (!this.current(version, epoch)) return; this.activity.set([]); this.activityLoaded.set(true); this.activityLoading.set(false); this.activityError.set('Activity history could not be loaded.'); },
    });
  }

  loadChildren(version = this.requestVersion, epoch = this.accessEpoch): void {
    this.childrenLoading.set(true);
    this.service.arrangementChildren(this.id, 'contributions').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { if (this.current(version, epoch)) this.contributions.set(response.results); }, error: () => { if (this.current(version, epoch)) this.contributions.set([]); } });
    this.service.arrangementChildren(this.id, 'elevate-commitments').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { if (this.current(version, epoch)) { this.commitments.set(response.results); this.childrenLoading.set(false); } }, error: () => { if (this.current(version, epoch)) this.childrenLoading.set(false); } });
  }

  loadDocuments(version = this.requestVersion, epoch = this.accessEpoch): void {
    if (!this.canManage()) { this.documents.set([]); this.documentsLoading.set(false); return; }
    this.documentsLoading.set(true); this.documentsError.set(null);
    this.service.arrangementDocuments(this.id, 'all').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (this.current(version, epoch) && this.canManage()) { this.documents.set(value); this.documentsLoading.set(false); } }, error: (error: HttpErrorResponse) => { if (this.current(version, epoch)) { this.documentsLoading.set(false); this.documentsError.set(error.status === 403 ? 'Agreement documents require private Sponsor management permission.' : 'Agreement documents could not be loaded.'); } } });
  }

  openAction(action: Action): void { if (!this.canManage() || !this.item() || (action !== 'confirm' && this.item()!.status !== 'CONFIRMED')) return; this.actionReason.set(''); this.action.set(action); }
  openChildDrawer(kind: ArrangementChildKind, child?: ArrangementChild): void { if (this.canManage() && this.item()) { this.editingChild.set(child ?? null); this.childForm.reset({ description: child?.description ?? '', estimated_value_gbp: child?.estimated_value_gbp ?? '', target_date: child?.target_date ?? '', status: child?.status ?? 'AGREED' }); this.childDrawer.set(kind); } }
  closeChildDrawer(): void { if (!this.saving()) { this.childDrawer.set(null); this.editingChild.set(null); } }
  closeDocumentUpload(): void { if (!this.saving()) { this.documentUploadOpen.set(false); this.selectedDocument.set(null); } }
  closeAmend(): void { if (!this.saving()) this.amendOpen.set(false); }
  openRenew(): void {
    const item = this.item();
    if (!item || !this.canManage() || !item.available_actions.includes('renew')) return;
    this.renewForm.reset({
      agreement_summary: item.agreement_summary,
      agreement_date: '',
      agreed_amount: item.agreed_amount ?? '',
      payment_due_date: '',
      start_date: item.end_date ? this.nextCalendarDay(item.end_date) : '',
      end_date: '',
      contribution_type: item.contribution_type,
      reason: '',
    });
    this.renewForm.markAsPristine();
    this.renewForm.markAsUntouched();
    this.renewOpen.set(true);
  }
  closeRenew(): void { if (!this.saving()) this.renewOpen.set(false); }
  closeAction(): void { if (!this.saving()) { this.action.set(null); this.actionReason.set(''); } }
  openPublicRecognitionAction(action: ArrangementRecognitionAction): void {
    const item = this.item();
    if (!this.canManage() || !item || !item.available_recognition_actions.includes(action)) return;
    this.publicRecognitionJustification.set('');
    this.publicRecognitionAction.set(action);
  }
  closePublicRecognitionAction(): void {
    if (!this.saving()) { this.publicRecognitionAction.set(null); this.publicRecognitionJustification.set(''); }
  }
  publicRecognitionTitle(): string { return this.publicRecognitionAction() === 'AUTHORISE' ? 'Authorise public recognition?' : 'Withdraw public recognition?'; }
  publicRecognitionMessage(): string {
    return this.publicRecognitionAction() === 'AUTHORISE'
      ? "This allows Elevate MK to publicly display the Sponsor’s name and logo for this sponsorship, subject to publication and eligibility requirements.\n\nFinancial details, private contact information and agreement documents will remain private."
      : 'This withdraws permission for public recognition under this arrangement. It does not cancel the sponsorship or change its financial records.';
  }
  publicRecognitionLabel(): string { return this.publicRecognitionAction() === 'AUTHORISE' ? 'Authorise recognition' : 'Withdraw recognition'; }
  publicRecognitionReasonLabel(): string { return this.publicRecognitionAction() === 'AUTHORISE' ? 'Reason for authorisation' : 'Reason for withdrawal'; }
  publicRecognitionReasonPlaceholder(): string { return this.publicRecognitionAction() === 'AUTHORISE' ? 'Enter the reason for authorising public recognition.' : 'Enter the reason for withdrawing public recognition.'; }
  confirmPublicRecognitionAction(): void {
    const item = this.item();
    const action = this.publicRecognitionAction();
    const justification = this.publicRecognitionJustification().trim();
    if (!item || !action || !this.canManage() || !item.available_recognition_actions.includes(action) || !justification || this.saving()) return;
    this.saving.set(true);
    const version = this.requestVersion;
    const epoch = this.accessEpoch;
    const payload = { expected_revision: item.revision, justification };
    const request = action === 'AUTHORISE'
      ? this.service.authorizeArrangementPublicRecognition(this.id, payload)
      : this.service.withdrawArrangementPublicRecognition(this.id, payload);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        if (!this.current(version, epoch) || !this.canManage()) { this.invalidate(); return; }
        this.item.set(response.arrangement);
        this.saving.set(false);
        this.closePublicRecognitionAction();
        this.toast.success(action === 'AUTHORISE' ? 'Public recognition authorised' : 'Public recognition withdrawn');
        this.load();
        this.loadActivity();
      },
      error: (error: HttpErrorResponse) => {
        if (!this.current(version, epoch) || !this.canManage()) { this.invalidate(); return; }
        this.saving.set(false);
        this.toast.error('Public recognition update failed', parseApiValidationError(error).summary ?? 'Refresh the agreement and try again.');
      },
    });
  }
  actionTitle(): string { return this.action() === 'confirm' ? 'Confirm agreement?' : this.action() === 'terminate' ? 'Terminate agreement?' : 'Cancel agreement?'; }
  actionMessage(): string {
    if (this.action() === 'confirm') return 'Confirming this arrangement finalises the draft agreement. Any subsequent changes to the agreed terms must be made through an amendment.\n\nPublic Sponsor recognition requires separate authorisation.';
    if (this.action() === 'terminate') return 'This will end the sponsorship agreement early.\n\nExisting financial obligations, agreement documents and historical records will remain unchanged. Separate renewal agreements will also remain unchanged.';
    return 'This will cancel the sponsorship agreement.\n\nFinancial records, agreement documents and renewal history will be retained. Cancellation does not automatically waive outstanding obligations or refund payments.';
  }
  actionReasonLabel(): string { return this.action() === 'terminate' ? 'Reason for termination' : this.action() === 'cancel' ? 'Reason for cancellation' : 'Reason'; }
  actionReasonPlaceholder(): string { return this.action() === 'terminate' ? 'Explain why this sponsorship agreement is being terminated.' : this.action() === 'cancel' ? 'Explain why this sponsorship agreement is being cancelled.' : 'Enter a reason'; }
  lifecycleCompactContext(): ConfirmationCompactContext | null {
    const item = this.item();
    if (!item || !['terminate', 'cancel'].includes(this.action() ?? '')) return null;
    const financial = (value: string | null): string => item.contribution_type === 'NON_FINANCIAL' ? 'Not applicable' : this.money(value, !item.is_private_projection);
    return {
      primary: item.sponsor.display_name,
      secondary: `${this.formatRenewalDate(item.start_date)} – ${item.end_date ? this.formatRenewalDate(item.end_date) : 'Open-ended'}`,
      detail: 'Agreement period',
      status: this.statusLabel(item.effective_status),
      statusTone: this.tone(item.effective_status),
      metrics: [
        { label: 'Agreed', value: financial(item.agreed_amount) },
        { label: 'Received', value: financial(item.received_amount) },
        { label: 'Outstanding', value: financial(item.outstanding_amount) },
      ],
    };
  }
  terminationCompactContext(): ConfirmationCompactContext | null { return this.lifecycleCompactContext(); }
  actionLabel(): string { return this.action() === 'confirm' ? 'Confirm agreement' : this.action() === 'terminate' ? 'Terminate agreement' : 'Cancel agreement'; }
  lifecycleActionVariant(): 'primary' | 'destructive' { return this.action() === 'confirm' ? 'primary' : 'destructive'; }
  lifecycleActionIconPath(): string { return this.action() === 'terminate' ? 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9h6v6H9z' : this.action() === 'cancel' ? 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3 6 6 6m0-6-6 6' : 'm5 12 4 4L19 6'; }
  confirmAction(): void {
    const item = this.item(); const action = this.action(); if (!item || !action || this.saving() || (action !== 'confirm' && !this.actionReason().trim())) return;
    this.saving.set(true); const version = this.requestVersion; const epoch = this.accessEpoch;
    const request = action === 'confirm' ? this.service.confirmArrangement(this.id, item.revision) : this.service.changeArrangementLifecycle(this.id, { action: action === 'terminate' ? 'TERMINATED' : 'CANCELLED', expected_revision: item.revision, reason: this.actionReason().trim() });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (!this.current(version, epoch) || !this.canManage()) { this.invalidate(); return; } this.item.set(value); this.saving.set(false); this.closeAction(); this.toast.success(action === 'confirm' ? 'Agreement confirmed' : action === 'terminate' ? 'Agreement terminated' : 'Agreement cancelled'); this.loadChildren(); this.loadDocuments(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.toast.error(action === 'confirm' ? 'Could not confirm agreement' : action === 'terminate' ? 'Could not terminate agreement' : 'Could not cancel agreement', parseApiValidationError(error).summary ?? 'Refresh the agreement and try again.'); } });
  }

  amend(): void { clearApiValidationErrors(this.amendForm); const item = this.item(); if (!item || !this.canManage() || item.status !== 'CONFIRMED' || this.amendForm.invalid || this.saving()) { this.amendForm.markAllAsTouched(); return; } this.saving.set(true); const value = this.amendForm.getRawValue(); const financial = value.contribution_type !== 'NON_FINANCIAL'; const payload: Record<string, unknown> = { expected_revision: item.revision, reason: value.reason.trim(), agreement_summary: value.agreement_summary, agreed_amount: financial ? (value.agreed_amount || null) : null, received_amount: financial ? (value.received_amount || '0') : '0', payment_due_date: financial ? (value.payment_due_date || null) : null, start_date: value.start_date || null, end_date: value.end_date || null, contribution_type: value.contribution_type }; this.service.amendArrangement(this.id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: updated => { this.item.set(updated); this.amendOpen.set(false); this.toast.success('Agreement amended'); this.load(); this.loadActivity(); }, error: (error: HttpErrorResponse) => this.handleFormError(this.amendForm, error, 'Amendment failed'), complete: () => this.saving.set(false) }); }
  renew(): void { clearApiValidationErrors(this.renewForm); const item = this.item(); if (!item || !this.canManage() || !item.available_actions.includes('renew') || this.renewForm.invalid || this.saving()) { this.renewForm.markAllAsTouched(); return; } this.saving.set(true); const value = this.renewForm.getRawValue(); const payload: Record<string, unknown> = { expected_revision: item.revision, reason: value.reason.trim(), agreement_summary: value.agreement_summary, agreement_date: value.agreement_date || null, agreed_amount: value.agreed_amount || null, payment_due_date: value.payment_due_date || null, start_date: value.start_date || null, end_date: value.end_date || null, contribution_type: value.contribution_type }; this.service.renewArrangement(this.id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.renewOpen.set(false); this.toast.success('Agreement renewed'); this.load(); }, error: (error: HttpErrorResponse) => this.handleFormError(this.renewForm, error, 'Could not renew agreement'), complete: () => this.saving.set(false) }); }

  addChild(kind: ArrangementChildKind): void { clearApiValidationErrors(this.childForm); const item = this.item(); const editing = this.editingChild(); if (!item || !this.canManage() || this.childForm.invalid || this.saving()) { this.childForm.markAllAsTouched(); return; } this.saving.set(true); const value = this.childForm.getRawValue(); const payload = { expected_revision: editing?.revision ?? item.revision, expected_arrangement_revision: item.revision, description: value.description.trim(), estimated_value_gbp: value.estimated_value_gbp || null, target_date: value.target_date || null, status: value.status }; const request = editing ? this.service.updateArrangementChild(this.id, kind, editing.id, payload) : this.service.createArrangementChild(this.id, kind, payload); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.saving.set(false); this.closeChildDrawer(); this.toast.success(editing ? 'Fulfilment updated' : kind === 'contributions' ? 'Contribution added' : 'Commitment added'); this.load(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.handleFormError(this.childForm, error, 'Child record failed'); } }); }
  updateChild(kind: ArrangementChildKind, child: ArrangementChild, status: ArrangementChild['status']): void { const item = this.item(); if (!item || !this.canManage() || status === child.status || this.saving()) return; this.saving.set(true); this.service.updateArrangementChild(this.id, kind, child.id, { expected_revision: child.revision, expected_arrangement_revision: item.revision, status }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.saving.set(false); this.toast.success('Fulfilment status updated'); this.load(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.toast.error('Status update failed', parseApiValidationError(error).summary ?? 'Refresh the arrangement and try again.'); } }); }
  selectDocument(file: File | null): void { this.selectedDocument.set(file); }
  uploadDocument(): void { const item = this.item(); const file = this.selectedDocument(); if (!item || !file || !this.canEditDocuments() || this.saving()) return; this.saving.set(true); this.service.uploadArrangementDocument(this.id, file, item.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.saving.set(false); this.selectedDocument.set(null); this.documentUploadOpen.set(false); this.toast.success('Agreement document uploaded'); this.load(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.toast.error('Document upload failed', parseApiValidationError(error).summary ?? 'Only an approved PDF can be uploaded.'); } }); }
  requestDocumentRemoval(document: ArrangementDocument): void { if (this.canEditDocuments() && document.is_active) this.documentToRemove.set(document); }
  cancelDocumentRemoval(): void { if (!this.saving()) this.documentToRemove.set(null); }
  removeDocument(): void { const item = this.item(); const document = this.documentToRemove(); if (!item || !document || !this.canEditDocuments() || this.saving()) return; this.saving.set(true); this.service.removeArrangementDocument(this.id, document.id, document.revision, item.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.saving.set(false); this.documentToRemove.set(null); this.toast.success('Agreement document removed', 'The historical document record remains available to authorized staff.'); this.load(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.toast.error('Document removal failed', parseApiValidationError(error).summary ?? 'Refresh the arrangement and try again.'); } }); }
  openDocumentEditor(document: ArrangementDocument): void { if (!this.canEditDocuments()) return; this.documentEditor.set(document); this.documentName.set(document.original_filename); this.replacementDocument.set(null); }
  closeDocumentEditor(): void { if (!this.saving()) { this.documentEditor.set(null); this.replacementDocument.set(null); } }
  selectReplacement(file: File | null): void { this.replacementDocument.set(file); }
  saveDocumentEdits(): void {
    const item = this.item(); const document = this.documentEditor(); const replacement = this.replacementDocument(); const name = this.documentName().trim();
    if (!item || !document || !this.canEditDocuments() || this.saving() || (!replacement && name === document.original_filename)) return;
    this.saving.set(true); const payload = { expected_revision: document.revision, expected_arrangement_revision: item.revision, ...(name !== document.original_filename ? { original_filename: name } : {}), ...(replacement ? { file: replacement } : {}) };
    const version = this.requestVersion; const epoch = this.accessEpoch;
    this.service.updateArrangementDocument(this.id, document.id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { if (!this.current(version, epoch) || !this.canManage()) { this.invalidate(); return; } this.saving.set(false); this.documentEditor.set(null); this.replacementDocument.set(null); this.toast.success('Agreement document updated'); this.load(); }, error: (error: HttpErrorResponse) => { this.saving.set(false); this.toast.error('Document update failed', parseApiValidationError(error).summary ?? 'The document may be stale or the arrangement may no longer be editable. Refresh and try again.'); } });
  }
  openDocumentPreview(document: ArrangementDocument): void { if (this.canManage()) this.previewDocument.set(document); }
  closeDocumentPreview(): void { this.previewDocument.set(null); }
  previewUrl(): string | null { const document = this.previewDocument(); return document?.access_url ?? null; }
  previewLoader(): DocumentPreviewLoader | null { const document = this.previewDocument(); if (!document) return null; const streamUrl = document.access_url.replace(/\/access\/?$/, '/preview/'); return (signal: AbortSignal) => firstValueFrom(this.media.load$(document.access_url, streamUrl, signal)); }
  downloadDocument(document: ArrangementDocument): void { if (!this.canManage()) return; const streamUrl = `${document.access_url.replace(/\/access\/?$/, '/preview/')}`; this.media.load$(document.access_url, streamUrl).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: data => downloadProtectedMedia(data, document.original_filename, document.mime_type), error: () => this.toast.error('Document unavailable', 'The protected agreement document could not be retrieved.') }); }
  documentSize(bytes: number): string { return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
  initials(): string { return (this.item()?.sponsor.display_name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  statusDiffers(arrangement: SponsorshipArrangement): boolean { return arrangement.status !== arrangement.effective_status; }
  hasRenewalLineage(arrangement: SponsorshipArrangement): boolean { return !!arrangement.renewal_lineage && (!!arrangement.renewal_lineage.predecessor || arrangement.renewal_lineage.successors.length > 0); }
  scopeLabel(scope: string): string { return scope === 'ORGANIZATION_WIDE' ? 'Organisation-wide' : scope === 'EVENT_SERIES' ? 'Event Series' : 'Event'; }
  contributionLabel(value: string): string { return value === 'NON_FINANCIAL' ? 'Non-financial' : value === 'FINANCIAL' ? 'Financial' : 'Mixed'; }
  money(value: string | null, restricted = false): string { return restricted ? 'Restricted' : formatGbp(value); }
  paymentStatusLabel(value: SponsorshipArrangement['payment_status']): string { return ({ NOT_APPLICABLE: 'Not applicable', AGREED: 'Agreed', UNPAID: 'Unpaid', PARTIALLY_PAID: 'Partially paid', PAID: 'Paid' } as Record<string, string>)[value] ?? 'Not recorded'; }
  paymentStatusTone(value: SponsorshipArrangement['payment_status']): StatusBadgeTone { return value === 'PAID' ? 'success' : value === 'PARTIALLY_PAID' || value === 'UNPAID' ? 'warning' : 'info'; }
  statusLabel(value: string): string { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
  formatDate(value: string | null): string { if (!value) return 'Not recorded'; const [year, month, day] = value.slice(0, 10).split('-'); return `${day}/${month}/${year}`; }
  formatRenewalDate(value: string | null): string { if (!value) return 'Open-ended'; return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`)); }
  private nextCalendarDay(value: string): string { const [year, month, day] = value.slice(0, 10).split('-').map(Number); const date = new Date(Date.UTC(year, month - 1, day + 1)); return date.toISOString().slice(0, 10); }
  isOverdue(arrangement: SponsorshipArrangement): boolean { return !!arrangement.payment_due_date && !!arrangement.outstanding_amount && Number(arrangement.outstanding_amount) > 0 && arrangement.payment_due_date < new Date().toISOString().slice(0, 10); }
  tone(status: string): StatusBadgeTone { return status === 'CONFIRMED' || status === 'ACTIVE' || status === 'FULFILLED' ? 'success' : status === 'DRAFT' || status === 'SCHEDULED' || status === 'AGREED' ? 'info' : status === 'CANCELLED' || status === 'TERMINATED' ? 'archived' : 'warning'; }
  fieldError(form: Pick<FormGroup, 'get'>, name: string): string | null { const errors = form.get(name)?.errors; return (errors?.['api'] as string | undefined) ?? (errors?.['currency'] as string | undefined) ?? null; }
  private handleFormError(form: FormGroup, error: HttpErrorResponse, title: string): void { const parsed = parseApiValidationError(error); const unmapped = applyApiValidationErrors(form, parsed); const message = parsed.summary ?? (Object.keys(parsed.fields).length ? 'Please correct the highlighted fields.' : 'The request could not be completed. Try again.'); this.toast.error(title, unmapped.length ? `${message} ${unmapped.join(' ')}` : message); }
  private current(version: number, epoch: number): boolean { return version === this.requestVersion && epoch === this.accessEpoch && this.access.hasCapability('EVENTS_READ'); }
  private invalidate(): void { this.accessEpoch += 1; this.requestVersion += 1; this.item.set(null); this.contributions.set([]); this.commitments.set([]); this.documents.set([]); this.activity.set([]); this.activityLoaded.set(false); this.activityError.set(null); this.publicRecognitionAction.set(null); this.publicRecognitionJustification.set(''); this.saving.set(false); this.loading.set(false); this.error.set('Arrangement access is no longer available.'); }
}
