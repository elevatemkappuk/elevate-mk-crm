import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { AuthService } from '../../core/auth/auth.service';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { DetailListComponent, DetailListItem } from '../../shared/ui/detail-list.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-administrator-proposals-page',
  imports: [CommonModule, FormsModule, StateMessageComponent, StatusBadgeComponent, CrmDrawerComponent, DetailListComponent],
  templateUrl: './administrator-proposals-page.component.html',
  styleUrl: './administrator-proposals-page.component.css',
})
export class AdministratorProposalsPageComponent {
  private readonly service = inject(StaffManagementService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly proposals = signal<Array<Record<string, any>>>([]);
  readonly selected = signal<Record<string, any> | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly query = signal('');
  readonly status = signal('');
  readonly operation = signal('');
  readonly page = signal(1);
  readonly hasNext = signal(false);
  readonly hasPrevious = signal(false);
  readonly action = signal<{ proposal: Record<string, any>; kind: 'approve' | 'reject' | 'cancel' } | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);
  readonly decisionError = signal<string | null>(null);
  readonly actorNames = signal<Record<string, string>>({});

  constructor() { this.load(); this.loadActorNames(); }
  load(): void { this.loading.set(true); this.error.set(null); const query: Record<string, string | number> = { page: this.page(), page_size: 25 }; if (this.query()) query['q'] = this.query(); if (this.status()) query['status'] = this.status(); if (this.operation()) query['operation'] = this.operation(); this.service.administratorProposals(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { this.proposals.set(response.results.map(proposal => ({ ...proposal, requested_role: staffRoleLabel(typeof proposal['requested_role'] === 'string' ? proposal['requested_role'] : null) }))); this.hasNext.set(Boolean(response.next)); this.hasPrevious.set(Boolean(response.previous)); this.loading.set(false); }, error: () => { this.error.set('Administrator proposals could not be loaded.'); this.loading.set(false); } }); }
  loadActorNames(): void { this.service.list({ page: 1, page_size: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { const names: Record<string, string> = {}; response.results.forEach(row => { if (row.user_id !== null) names[String(row.user_id)] = row.display_name; }); const current = this.auth.currentUser(); if (current) names[String(current.id)] = `${current.person?.first_name ?? ''} ${current.person?.last_name ?? ''}`.trim() || 'Current Administrator'; this.actorNames.set(names); }, error: () => undefined }); }
  search(): void { this.page.set(1); this.load(); }
  clear(): void { this.query.set(''); this.status.set(''); this.operation.set(''); this.search(); }
  nextPage(): void { if (this.hasNext()) { this.page.update(value => value + 1); this.load(); } }
  previousPage(): void { if (this.hasPrevious()) { this.page.update(value => Math.max(1, value - 1)); this.load(); } }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  operationLabel(value: unknown): string { return ({ ONBOARD: 'Onboard Administrator', PROMOTE_EXISTING: 'Promote existing Staff', REACTIVATE: 'Reactivate Staff' } as Record<string, string>)[String(value)] ?? this.humanizeStatus(value); }
  statusLabel(value: unknown): string { return ({ PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled', EXPIRED: 'Expired', INVALIDATED: 'Invalidated', EFFECTED: 'Completed' } as Record<string, string>)[String(value)] ?? this.humanizeStatus(value); }
  statusTone(value: unknown): 'success' | 'warning' | 'error' | 'neutral' { return value === 'APPROVED' || value === 'EFFECTED' ? 'success' : value === 'PENDING' ? 'warning' : value === 'REJECTED' || value === 'CANCELLED' || value === 'EXPIRED' || value === 'INVALIDATED' ? 'error' : 'neutral'; }
  humanizeStatus(value: unknown): string { return String(value).replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase()); }
  approvalGuidance(proposal: Record<string, any>): string {
    if (proposal['operation'] === 'ONBOARD') return 'Approval will issue an invitation. Administrator access becomes active only after the invitation is accepted.';
    if (proposal['operation'] === 'REACTIVATE' && (proposal['invitation_issued'] === true || proposal['requires_invitation'] === true)) return 'This legacy request is invitation-backed. Approval will issue the invitation, and Administrator access becomes active after acceptance.';
    if (proposal['operation'] === 'REACTIVATE') return 'Approval immediately restores Administrator access for this eligible previously activated account. The staff member will need to sign in again.';
    return 'Approval immediately grants Administrator access. The staff member will need to sign in again.';
  }
  select(proposal: Record<string, any>): void { this.service.administratorProposal(String(proposal['public_id'])).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.selected.set({ ...value, requested_role: staffRoleLabel(typeof value['requested_role'] === 'string' ? value['requested_role'] : null) }), error: () => this.error.set('Proposal details could not be loaded.') }); }
  closeReview(): void { if (!this.saving()) { this.action.set(null); this.reason.set(''); this.decisionError.set(null); this.selected.set(null); } }
  detailItems(proposal: Record<string, any>): DetailListItem[] {
    const items: DetailListItem[] = [
      { label: 'Staff member', value: this.textValue(proposal['target_name']) },
      { label: 'Requested operation', value: this.operationLabel(proposal['operation']) },
      { label: 'Requested role', value: this.textValue(proposal['requested_role']) },
      { label: 'Requesting Administrator', value: this.actorName(proposal['proposed_by_id']) },
      { label: 'Requested', value: this.dateValue(proposal['created_at']) },
      { label: 'Expires', value: this.dateValue(proposal['expires_at']) },
    ];
    if (proposal['approved_by_id'] !== null && proposal['approved_by_id'] !== undefined) items.push({ label: 'Approved by Administrator', value: this.actorName(proposal['approved_by_id']) });
    return items;
  }
  isRequester(proposal: Record<string, any>): boolean { return proposal['proposed_by_id'] === this.auth.currentUser()?.id; }
  actorName(value: unknown): string { return value === null || value === undefined ? 'Not provided' : this.actorNames()[String(value)] ?? 'Unavailable'; }
  textValue(value: unknown): string { return typeof value === 'string' && value.trim() ? value : 'Not provided'; }
  dateValue(value: unknown): string { return typeof value === 'string' && value ? new Date(value).toLocaleString() : 'Not provided'; }
  updateReason(value: string): void { this.reason.set(value); this.decisionError.set(null); }
  orderedActions(value: unknown): Array<'reject' | 'cancel' | 'approve'> {
    const permitted = new Set(Array.isArray(value) ? value : []);
    return (['reject', 'cancel', 'approve'] as const).filter(action => permitted.has(action));
  }
  begin(proposal: Record<string, any>, kind: 'approve' | 'reject' | 'cancel'): void { this.reason.set(''); this.decisionError.set(null); if (kind === 'approve') { this.submit(proposal, kind); return; } this.action.set({ proposal, kind }); }
  close(): void { if (!this.saving()) { this.action.set(null); this.reason.set(''); this.decisionError.set(null); } }
  confirm(): void { const pending = this.action(); if (!pending) return; if (!this.reason().trim()) { this.decisionError.set('A decision reason is required.'); return; } this.submit(pending.proposal, pending.kind); }
  submit(proposal: Record<string, any>, kind: 'approve' | 'reject' | 'cancel'): void { this.saving.set(true); this.decisionError.set(null); this.service.administratorProposalAction(String(proposal['public_id']), kind, this.reason().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.saving.set(false); this.action.set(null); this.selected.set(null); this.reason.set(''); this.load(); this.loadActorNames(); this.service.requestRefresh(); const title = kind === 'approve' ? 'Approval completed' : kind === 'reject' ? 'Request rejected' : 'Request cancelled'; const description = kind === 'approve' ? 'The Administrator request was approved and the invitation was queued.' : kind === 'reject' ? 'The Administrator request was rejected.' : 'The Administrator request was cancelled.'; this.toast.success(title, description); }, error: (error: { error?: { reason?: string[]; non_field_errors?: string[]; detail?: string } }) => { this.saving.set(false); const reasonError = error.error?.reason?.[0] || error.error?.non_field_errors?.[0]; this.decisionError.set(reasonError || error.error?.detail || 'The proposal is no longer actionable or could not be updated.'); this.toast.error('Approval action failed', 'The request was not changed.'); } }); }
}
