import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { canManagePeople } from '../../core/auth/auth-access';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CampaignService } from '../../core/marketing/campaign.service';
import { Campaign, CampaignRecipientSnapshot, campaignCriteriaSummary, campaignStatusLabel, campaignStatusTone, recipientDecisionLabel, recipientReasonLabel, recipientReconciliationReason, sanitizeCampaignForContactAccessLoss } from '../../core/marketing/campaign.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';

type ProviderAction = 'prepare' | 'retry' | null;
type LifecycleAction = 'archive' | 'restore' | 'delete' | null;

@Component({
  selector: 'app-campaign-detail-page',
  imports: [CommonModule, RouterLink, StatusBadgeComponent, ConfirmationDialogComponent],
  template: `
    <section class="page">
      <a class="back-link" routerLink="/marketing/campaigns">Back to Campaigns</a>
      @if (loading()) { <section class="state-card" aria-live="polite" aria-busy="true"><p>Loading campaign...</p></section> }
      @else if (errorMessage() && !campaign()) { <section class="state-card state-card-error" aria-live="polite"><p role="alert">{{ errorMessage() }}</p><div class="crm-actions"><button class="crm-button crm-button--secondary" type="button" (click)="load()">Retry</button><a class="crm-button crm-button--secondary back-link" routerLink="/marketing/campaigns">Back to Campaigns</a></div></section> }
      @else if (campaign(); as current) {
        <header class="heading"><div class="heading-copy"><p class="eyebrow">Campaign review</p><h1>{{ current.name }}</h1><p class="intro">Recipients come from the saved audience criteria and are checked again before preparation.</p></div><div class="header-side"><div class="status-stack"><app-status-badge [label]="statusLabel(current)" [tone]="statusTone(current)" />@if (current.is_archived) { <span class="lifecycle-badge">Archived</span> }</div><div class="lifecycle-actions" aria-label="Campaign lifecycle actions">@if (current.can_archive) { <button class="crm-button crm-button--quiet" type="button" [disabled]="lifecycleSubmitting()" (click)="lifecycleAction.set('archive')">Archive campaign</button> } @if (current.can_restore) { <button class="crm-button crm-button--quiet" type="button" [disabled]="lifecycleSubmitting()" (click)="lifecycleAction.set('restore')">Restore campaign</button> } @if (current.can_delete) { <button class="crm-button crm-button--destructive" type="button" [disabled]="lifecycleSubmitting()" (click)="lifecycleAction.set('delete')">Delete draft</button> }</div></div></header>
        @if (errorMessage()) { <p class="error" role="alert">{{ errorMessage() }}</p> }
        @if (successMessage()) { <p class="success" role="status">{{ successMessage() }}</p> }
        @if (current.is_archived) { <section class="state-card archived-notice"><h2>Archived campaign</h2><p>This campaign is archived. Restore it to continue campaign preparation. Its workflow status, recipient snapshot, preparation history, and Brevo resources are preserved.</p></section> }
        @if (current.status === 'DRAFT' && !current.is_archived && !current.current_preparation) { <section class="card draft-workflow-panel"><div class="draft-workflow-columns"><div class="draft-workflow-primary"><h2>Prepare campaign</h2><div><h3>Audience</h3><div class="criteria-list">@for (item of criteriaSummary(current); track item) { <span>{{ item }}</span> }</div></div><div class="draft-guidance"><strong>Recipients haven't been prepared yet</strong><p class="note">We'll check the selected audience against current email marketing eligibility before preparing the Campaign.</p>@if (canManage()) { <button class="crm-button crm-button--primary" type="button" [disabled]="preparing()" (click)="prepare()">{{ preparing() ? 'Preparing recipients...' : 'Prepare recipients' }}</button> }</div></div><div class="draft-next-steps"><h2>What happens next</h2><ol><li><strong>Check recipients</strong><p class="note">Current email marketing eligibility is checked again.</p></li><li><strong>Save recipient snapshot</strong><p class="note">Included and excluded recipients are recorded for this Campaign.</p></li><li><strong>Prepare in Brevo</strong><p class="note">Eligible recipients can then be prepared for the email campaign.</p></li></ol></div></div></section> } @else { <section class="card campaign-summary"><h2>Campaign summary</h2><div class="summary-content"><div><h3>Audience</h3><div class="criteria-list">@for (item of criteriaSummary(current); track item) { <span>{{ item }}</span> }</div></div><div>@if (current.status === 'DRAFT' && !current.is_archived && !current.current_preparation) { <div class="preparation-summary"><h3>Preparation</h3><strong>Not prepared</strong><p class="note">Recipients will be checked against current marketing eligibility before this Campaign is prepared.</p>@if (canManage()) { <button class="crm-button crm-button--primary" type="button" [disabled]="preparing()" (click)="prepare()">{{ preparing() ? 'Preparing recipients...' : 'Prepare recipients' }}</button> }</div> } @else { <h3>Selection</h3><p class="note">{{ selectionSummary(current) }}</p> }</div></div></section> }
        @if (current.status === 'SNAPSHOT_READY' && !current.is_archived && canManage()) { <section class="action-card"><div><h2>Recipients ready</h2><p>Prepare the current eligible recipients in a dedicated Brevo list. Consent will be checked again first; the email will still be edited and sent from Brevo.</p></div><button class="crm-button crm-button--primary" type="button" [disabled]="providerPreparing()" (click)="providerAction.set('prepare')">{{ providerPreparing() ? 'Preparing in Brevo...' : 'Prepare in Brevo' }}</button></section> }
        @if (current.status === 'PREPARING' || current.current_preparation?.status === 'PREPARING') { <section class="state-card progress-card" aria-live="polite" aria-busy="true"><h2>Preparing recipients</h2><p>The saved recipient snapshot is being created. This page will show the decisions when preparation is complete.</p></section> }
        @if (current.current_preparation?.status === 'PROVIDER_PREPARING') { <section class="state-card progress-card" aria-live="polite" aria-busy="true"><h2>Preparing in Brevo</h2><p>Recipients are being prepared in Brevo. Refresh this page when the operation has completed.</p></section> }
        @if (current.status === 'PROVIDER_FAILED') { <section class="state-card state-card-error"><h2>Brevo preparation failed</h2><p>{{ safeProviderMessage(current) }}</p><p>Previously completed preparation work will be reused where possible.</p>@if (!current.is_archived && canManage()) { <button class="crm-button crm-button--primary" type="button" [disabled]="providerPreparing()" (click)="providerAction.set('retry')">{{ providerPreparing() ? 'Retrying...' : 'Retry Brevo preparation' }}</button> }</section> }
        @if (current.status === 'NO_READY_RECIPIENTS') { <section class="state-card"><h2>No recipients ready</h2><p>No recipients remained ready for provider preparation after the current consent and provider checks.</p><p>Review the audience criteria and current consent status before preparing this Campaign again.</p></section> }
        @if (current.status === 'PREPARED') { <section class="provider-card"><div><p class="eyebrow">Brevo</p><h2>Ready in Brevo</h2>@if (current.current_preparation; as prep) { <p>{{ preparedRecipientsMessage(prep.provider_ready_count) }}</p> }<p>Continue in Brevo to edit the email, preview it, schedule it, or send it.</p>@if (current.current_preparation?.brevo_campaigns_url; as campaignsUrl) { <a class="crm-button crm-button--primary" [href]="campaignsUrl" target="_blank" rel="noopener noreferrer">Open Brevo Campaigns <span aria-hidden="true">&#8599;</span></a> }</div>@if (current.current_preparation?.brevo_editor_url; as editorUrl) { <a class="crm-button crm-button--primary" [href]="editorUrl" target="_blank" rel="noopener noreferrer">Open in Brevo <span aria-hidden="true">Ã¢â€ â€”</span></a> } @else { <p class="fallback">Campaign draft created in Brevo. Open Brevo Campaigns to continue editing.</p> }</section> }
        @if (current.status === 'RECONCILIATION_REQUIRED') { <section class="state-card state-card-warning attention-card"><h2>Needs attention</h2><p>{{ current.current_preparation?.provider_ready_count ?? 0 }} of {{ current.current_preparation?.included_count ?? 0 }} included recipients are ready in Brevo.</p><p>{{ current.current_preparation?.provider_issue_count ?? 0 }} recipients need review.</p><p>Review the affected people below before retrying. Completed preparation work will be preserved. Restrictive Brevo states will not be automatically cleared.</p>@if (recipientsLoadError()) { <p class="error" role="alert">The Campaign recipient list could not be loaded. Try again.</p><button class="crm-button crm-button--secondary" type="button" (click)="loadRecipients(current.id)">Retry</button> } @else if (attentionRecipients().length) { <div class="attention-list">@for (recipient of attentionRecipients(); track recipient.id) { <article class="attention-item"><div class="attention-copy"><h3>{{ recipient.first_name_snapshot }} {{ recipient.last_name_snapshot }}</h3><strong>{{ reconciliationReason(recipient).title }}</strong><p>{{ reconciliationReason(recipient).explanation }}</p></div><a class="crm-button crm-button--secondary" [routerLink]="['/people', recipient.person]" [queryParams]="{ campaign: current.id }">Review person</a></article> }</div> } @else if (!recipientsLoading()) { <p>No unresolved recipient issues were returned.</p> }</section> }
        @if (current.status === 'RECONCILIATION_REQUIRED' && !current.is_archived && canRetryProvider(current) && canManage()) { <section class="action-card retry-card"><div><h2>Ready to retry?</h2><p>After reviewing the affected people, retry Brevo preparation. Completed preparation work will be reused where possible.</p></div><button class="crm-button crm-button--primary" type="button" [disabled]="providerPreparing()" (click)="providerAction.set('retry')">{{ providerPreparing() ? 'Retrying...' : 'Retry Brevo preparation' }}</button></section> }
        @if (current.current_preparation && current.current_preparation.status !== 'PREPARING') { <section class="card recipients-card"><h2>Campaign recipients</h2><p class="note">Recipients included in the saved Campaign preparation.</p>@if (recipientsLoading()) { <p aria-live="polite" aria-busy="true">Loading recipients...</p> } @else if (recipientsLoadError()) { <p class="error" role="alert">The Campaign recipient list could not be loaded. Try again above.</p> } @else { @if (includedRecipients().length) { <div class="table-wrap"><table class="campaign-recipient-table" aria-label="Campaign recipients"><thead><tr><th scope="col">Name</th><th scope="col">Email</th></tr></thead><tbody>@for (recipient of includedRecipients(); track recipient.id) { <tr><td>{{ recipient.first_name_snapshot }} {{ recipient.last_name_snapshot }}</td><td class="email-cell">{{ recipient.email_snapshot || 'No email snapshot' }}</td></tr>}</tbody></table></div> } @else { <p>No recipients were included in this Campaign.</p> } @if (excludedRecipients().length) { <details class="excluded-disclosure"><summary>Excluded from this Campaign ({{ excludedRecipients().length }})</summary><div class="table-wrap"><table class="campaign-recipient-table" aria-label="Excluded Campaign recipients"><thead><tr><th scope="col">Name</th><th scope="col">Reason</th></tr></thead><tbody>@for (recipient of excludedRecipients(); track recipient.id) { <tr><td>{{ recipient.first_name_snapshot }} {{ recipient.last_name_snapshot }}</td><td>{{ reasonLabel(recipient.exclusion_reason) }}</td></tr>}</tbody></table></div></details> } } </section> }
      }
    </section>
    <app-confirmation-dialog [open]="providerAction() !== null" [title]="providerAction() === 'retry' ? 'Retry Brevo preparation?' : 'Prepare in Brevo?'" [message]="providerConfirmationMessage()" [confirmLabel]="providerAction() === 'retry' ? 'Retry preparation' : 'Prepare in Brevo'" [busy]="providerPreparing()" (confirmed)="prepareProvider()" (cancelled)="providerAction.set(null)" />
    <app-confirmation-dialog [open]="lifecycleAction() !== null" [title]="lifecycleTitle()" [message]="lifecycleMessage()" [confirmLabel]="lifecycleAction() === 'delete' ? 'Delete draft' : lifecycleAction() === 'archive' ? 'Archive campaign' : 'Restore campaign'" [busy]="lifecycleSubmitting()" (confirmed)="confirmLifecycleAction()" (cancelled)="lifecycleAction.set(null)" />
  `,
  styles: `
    :host { display:block; } .page { display:grid; gap:var(--crm-space-4); } .back-link { color:var(--crm-text-secondary); font-weight:600; } .heading { display:flex; justify-content:space-between; align-items:end; gap:1rem; } .status-stack { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; } .lifecycle-badge { padding:.3rem .55rem; border-radius:999px; background:var(--crm-warning-surface); color:var(--crm-text-strong); font-size:var(--crm-font-sm); font-weight:700; } h1,h2,p { margin:0; } h1 { color:var(--crm-text-strong); font-size:clamp(1.45rem,2.5vw,2rem); } h2 { color:var(--crm-text-strong); font-size:var(--crm-font-lg); } h3 { margin:0; color:var(--crm-text-strong); font-size:var(--crm-font-md); } .eyebrow { margin-bottom:.25rem; color:var(--crm-text-muted); font-size:var(--crm-font-sm); font-weight:700; text-transform:uppercase; } .intro,.note,.action-card p,.provider-card p { margin-top:.45rem; color:var(--crm-text-secondary); line-height:1.5; } .success { color:var(--crm-success); font-weight:600; } .card,.state-card,.action-card,.provider-card { display:grid; gap:.8rem; padding:1.2rem 1.25rem; border:1px solid var(--crm-border); border-radius:var(--crm-radius-lg); background:var(--crm-surface); box-shadow:var(--crm-shadow-sm); } .summary-content { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:1.5rem; }  .draft-workflow-columns { display:grid; grid-template-columns:5fr 3fr; gap:var(--crm-space-6); } .draft-next-steps{padding-left:1.5rem;border-left:1px solid var(--crm-border)} .draft-guidance { display:grid; gap:.45rem; margin-top:.2rem; } .draft-guidance strong { color:var(--crm-text-strong); } .draft-guidance .crm-button { width:fit-content; max-width:100%; justify-self:start; } .preparation-summary { display:grid; gap:.45rem; } .preparation-summary strong { color:var(--crm-text-strong); } .preparation-summary .crm-button { justify-self:start; } .criteria-list { display:flex; flex-wrap:wrap; } .criteria-list { gap:.4rem .6rem; color:var(--crm-text-secondary); } .archived-notice,.state-card-warning,.attention-card { border-color:var(--crm-warning); } .action-card,.provider-card { grid-template-columns:1fr auto; align-items:center; border-color:var(--crm-shell-accent); background:color-mix(in srgb,var(--crm-shell-accent) 10%,var(--crm-surface)); } .provider-card { border-color:var(--crm-success); background:var(--crm-success-surface); } .state-card-error,.error { border-color:var(--crm-error); color:var(--crm-error); } .attention-list { display:grid; gap:.75rem; } .attention-item { display:grid; gap:.3rem; padding:.85rem 0; border-top:1px solid var(--crm-border); } .attention-item strong { color:var(--crm-text-strong); } .attention-item p { color:var(--crm-text-secondary); line-height:1.5; } .fallback { grid-column:1 / -1; } .table-wrap { overflow-x:auto; } table { width:100%; border-collapse:collapse; } .campaign-recipient-table { table-layout:fixed; } .campaign-recipient-table th:first-child { width:55%; } th,td { padding:.75rem .5rem; border-bottom:1px solid var(--crm-border); text-align:left; overflow-wrap:anywhere; } th { color:var(--crm-text-muted); font-size:var(--crm-font-sm); } td { color:var(--crm-text-secondary); } @media (max-width:700px) { .heading { align-items:start; flex-direction:column; } .summary-content { grid-template-columns:1fr; } .action-card,.provider-card { grid-template-columns:1fr; } .draft-workflow-columns { grid-template-columns:1fr; } .draft-next-steps{border:0;border-top:1px solid var(--crm-border)} }
    .heading { align-items:flex-start; }
    .heading-copy { min-width:0; }
    .header-side { display:grid; justify-items:end; gap:var(--crm-space-2); }
    .lifecycle-actions { display:flex; justify-content:flex-end; align-items:center; flex-wrap:wrap; gap:var(--crm-space-2); }
    .lifecycle-actions .crm-button { min-height:var(--crm-control-height-sm); padding:var(--crm-space-1) var(--crm-space-3); }
    .attention-item { grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:var(--crm-space-4); }
    .attention-copy { display:grid; gap:.3rem; min-width:0; }
    .attention-item .crm-button { justify-self:end; white-space:nowrap; }
    @media (max-width:700px) { .header-side { justify-items:start; } .lifecycle-actions { justify-content:flex-start; } .attention-item { grid-template-columns:1fr; } .attention-item .crm-button { justify-self:start; } }
  `,
})
export class CampaignDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(CampaignService);
  private readonly auth = inject(AuthService);
  private readonly staffAccess = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  private recipientRequestEpoch = 0;
  private recipientAccessAvailable: boolean | null = null;
  readonly campaign = signal<Campaign | null>(null);
  readonly recipients = signal<CampaignRecipientSnapshot[]>([]);
  readonly recipientsLoadError = signal(false);
  readonly loading = signal(true);
  readonly recipientsLoading = signal(false);
  readonly preparing = signal(false);
  readonly providerPreparing = signal(false);
  readonly providerAction = signal<ProviderAction>(null);
  readonly lifecycleAction = signal<LifecycleAction>(null);
  readonly lifecycleSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly canManage = () => canManagePeople(this.auth.currentUser());

  constructor() {
    effect(() => {
      const accessAvailable = this.staffAccess.isReady() && this.staffAccess.hasCapability('PERSON_CONTACT_READ');
      if (this.recipientAccessAvailable === accessAvailable) return;
      this.recipientAccessAvailable = accessAvailable;
      if (!accessAvailable) {
        this.invalidateRecipientState();
        this.campaign.update((current) => current ? sanitizeCampaignForContactAccessLoss(current) : current);
      }
    });
    this.load();
  }
  load(): void { const id = Number(this.route.snapshot.paramMap.get('id')); this.loading.set(true); this.errorMessage.set(null); this.service.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (campaign) => { this.campaign.set(this.recipientAccessAvailable === false ? sanitizeCampaignForContactAccessLoss(campaign) : campaign); this.loading.set(false); if (campaign.current_preparation) this.loadRecipients(id); }, error: (_error: HttpErrorResponse) => { this.loading.set(false); this.errorMessage.set('This campaign could not be loaded right now.'); } }); }
  prepare(): void { const id = this.campaign()?.id; if (!id || this.preparing()) return; this.preparing.set(true); this.errorMessage.set(null); this.service.prepare(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (campaign) => { this.campaign.set(campaign); this.preparing.set(false); this.loadRecipients(id); }, error: (error: HttpErrorResponse) => { this.preparing.set(false); const parsed = parseApiValidationError(error); this.errorMessage.set(error.status === 409 ? 'This campaign cannot be prepared in its current state.' : parsed.summary ?? 'Recipients could not be prepared right now.'); } }); }
  prepareProvider(): void { const id = this.campaign()?.id; if (!id || this.providerPreparing()) return; this.providerPreparing.set(true); this.errorMessage.set(null); this.service.prepareProvider(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.providerAction.set(null); this.providerPreparing.set(false); this.load(); }, error: (error: HttpErrorResponse) => { this.providerAction.set(null); this.providerPreparing.set(false); const parsed = parseApiValidationError(error); this.errorMessage.set(error.status === 409 ? 'This campaign cannot be prepared in Brevo in its current state.' : parsed.summary ?? 'Brevo preparation could not be completed right now.'); this.load(); } }); }
  confirmLifecycleAction(): void {
    const id = this.campaign()?.id;
    const action = this.lifecycleAction();
    if (!id || !action || this.lifecycleSubmitting()) return;
    this.lifecycleSubmitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (action === 'delete') {
      this.service.deleteCampaign(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.lifecycleAction.set(null); this.lifecycleSubmitting.set(false); void this.router.navigate(['/marketing/campaigns'], { queryParams: { lifecycle: this.route.snapshot.queryParamMap.get('lifecycle') || 'active' } }); },
        error: (error: HttpErrorResponse) => this.lifecycleError(error, action),
      });
      return;
    }
    const request = action === 'archive' ? this.service.archiveCampaign(id) : this.service.restoreCampaign(id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (campaign) => { this.lifecycleAction.set(null); this.lifecycleSubmitting.set(false); this.campaign.set(campaign); this.successMessage.set(action === 'archive' ? 'Campaign archived. Its history and Brevo resources were preserved.' : 'Campaign restored. Its workflow status and history were preserved.'); },
      error: (error: HttpErrorResponse) => this.lifecycleError(error, action),
    });
  }
  private lifecycleError(error: HttpErrorResponse, action: Exclude<LifecycleAction, null>): void { this.lifecycleAction.set(null); this.lifecycleSubmitting.set(false); this.errorMessage.set(error.status === 403 ? 'You do not have permission to change this Campaign.' : error.status === 409 ? 'This Campaign changed before the lifecycle action completed. Its current state has been refreshed.' : action === 'delete' ? 'The unused draft could not be deleted right now.' : 'The Campaign lifecycle action could not be completed right now.'); this.load(); }
  loadRecipients(id: number): void { const requestEpoch = ++this.recipientRequestEpoch; this.recipients.set([]); this.recipientsLoadError.set(false); this.recipientsLoading.set(true); this.loadRecipientPage(id, 1, [], requestEpoch); }
  private loadRecipientPage(id: number, pageNumber: number, accumulated: CampaignRecipientSnapshot[], requestEpoch: number): void { this.service.recipients(id, pageNumber, 100).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (page) => { if (requestEpoch !== this.recipientRequestEpoch) return; const results = [...accumulated, ...page.results]; if (page.next) { this.loadRecipientPage(id, pageNumber + 1, results, requestEpoch); } else { this.recipients.set(results); this.recipientsLoading.set(false); } }, error: () => { if (requestEpoch !== this.recipientRequestEpoch) return; this.recipients.set(accumulated); this.recipientsLoadError.set(true); this.recipientsLoading.set(false); } }); }
  private invalidateRecipientState(): void { this.recipientRequestEpoch += 1; this.recipients.set([]); this.recipientsLoadError.set(true); this.recipientsLoading.set(false); }
  criteriaSummary(campaign: Campaign): string[] { return campaignCriteriaSummary(campaign.audience_selection); }
  selectionSummary(campaign: Campaign): string { const prep = campaign.current_preparation; if (!prep) return 'Recipients have not been prepared yet.'; return `${prep.selected_count} ${prep.selected_count === 1 ? 'person' : 'people'} selected \u00b7 ${prep.included_count} included \u00b7 ${prep.excluded_count} excluded`; }
  preparedRecipientsMessage(count: number): string { return `All ${count} ${count === 1 ? 'recipient is' : 'recipients are'} prepared in Brevo.`; }
  statusLabel(campaign: Campaign): string { return campaignStatusLabel(campaign.current_preparation?.status === 'PROVIDER_PREPARING' ? 'PROVIDER_PREPARING' : campaign.status); }
  statusTone(campaign: Campaign) { return campaignStatusTone(campaign.current_preparation?.status === 'PROVIDER_PREPARING' ? 'PROVIDER_PREPARING' : campaign.status); }
  decisionLabel(decision: 'INCLUDED' | 'EXCLUDED'): string { return recipientDecisionLabel(decision); }
  reasonLabel(reason: string | null): string { return recipientReasonLabel(reason); }
  attentionRecipients(): CampaignRecipientSnapshot[] { return this.recipients().filter((recipient) => recipient.decision === 'INCLUDED' && recipient.provider_outcome === 'RECONCILIATION_REQUIRED'); }
  includedRecipients(): CampaignRecipientSnapshot[] { return this.recipients().filter((recipient) => recipient.decision === 'INCLUDED'); }
  excludedRecipients(): CampaignRecipientSnapshot[] { return this.recipients().filter((recipient) => recipient.decision === 'EXCLUDED'); }
  reconciliationReason(recipient: CampaignRecipientSnapshot) { return recipientReconciliationReason(recipient.provider_error_code); }
  canRetryProvider(campaign: Campaign): boolean { return campaign.current_preparation?.can_retry_provider_preparation === true; }
  safeProviderMessage(campaign: Campaign): string { const message = campaign.current_preparation?.provider_error_message; return message && message.length <= 240 && !/token|secret|credential|password|api[_ -]?key|authorization|https?:\/\//i.test(message) ? message : 'Brevo could not prepare this campaign. You can retry the preparation.'; }
  lifecycleTitle(): string { return this.lifecycleAction() === 'archive' ? 'Archive campaign?' : this.lifecycleAction() === 'restore' ? 'Restore campaign?' : 'Delete draft permanently?'; }
  lifecycleMessage(): string {
    if (this.lifecycleAction() === 'archive') return 'This campaign will leave the Active Campaigns view. Recipient, preparation, and history information will be preserved, and no Brevo resources will be deleted. You can restore it later.';
    if (this.lifecycleAction() === 'restore') return 'This campaign will return to Active Campaigns. Its existing workflow status and history will not change.';
    return 'This permanently deletes the genuinely unused Campaign draft and cannot be undone. Prepared or historical Campaigns cannot be deleted; they must be archived instead. This does not delete Brevo resources.';
  }
  providerConfirmationMessage(): string { const prep = this.campaign()?.current_preparation; if (this.providerAction() === 'retry' && this.campaign()?.status === 'RECONCILIATION_REQUIRED') return 'Use this after the recipient issues have been reviewed or resolved. Elevate will keep completed preparation work and re-check recipients that still need attention. Restrictive Brevo states will not be automatically cleared.'; const action = this.providerAction() === 'retry' ? 'retry this Brevo preparation' : 'prepare these recipients in Brevo'; return `This will ${action} after checking current marketing consent again. ${prep?.included_count ?? 0} included and ${prep?.excluded_count ?? 0} excluded recipients are in the current snapshot. The email will still be edited and sent from Brevo.`; }
}
