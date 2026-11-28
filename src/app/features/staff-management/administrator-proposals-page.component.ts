import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';

@Component({
  selector: 'app-administrator-proposals-page',
  imports: [CommonModule, FormsModule, ConfirmationDialogComponent, StateMessageComponent, StatusBadgeComponent, CrmSectionCardComponent],
  templateUrl: './administrator-proposals-page.component.html',
  styleUrl: './administrator-proposals-page.component.css',
})
export class AdministratorProposalsPageComponent {
  private readonly service = inject(StaffManagementService);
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

  constructor() { this.load(); }
  load(): void { this.loading.set(true); this.error.set(null); const query: Record<string, string | number> = { page: this.page(), page_size: 25 }; if (this.query()) query['q'] = this.query(); if (this.status()) query['status'] = this.status(); if (this.operation()) query['operation'] = this.operation(); this.service.administratorProposals(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { this.proposals.set(response.results.map(proposal => ({ ...proposal, requested_role: staffRoleLabel(typeof proposal['requested_role'] === 'string' ? proposal['requested_role'] : null) }))); this.hasNext.set(Boolean(response.next)); this.hasPrevious.set(Boolean(response.previous)); this.loading.set(false); }, error: () => { this.error.set('Administrator proposals could not be loaded.'); this.loading.set(false); } }); }
  search(): void { this.page.set(1); this.load(); }
  clear(): void { this.query.set(''); this.status.set(''); this.operation.set(''); this.search(); }
  nextPage(): void { if (this.hasNext()) { this.page.update(value => value + 1); this.load(); } }
  previousPage(): void { if (this.hasPrevious()) { this.page.update(value => Math.max(1, value - 1)); this.load(); } }
  operationLabel(value: unknown): string { return ({ ONBOARD: 'Onboard Administrator', PROMOTE_EXISTING: 'Promote existing Staff' } as Record<string, string>)[String(value)] ?? String(value); }
  statusLabel(value: unknown): string { return ({ PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled', EXPIRED: 'Expired' } as Record<string, string>)[String(value)] ?? String(value); }
  statusTone(value: unknown): 'success' | 'warning' | 'error' | 'neutral' { return value === 'APPROVED' ? 'success' : value === 'PENDING' ? 'warning' : value === 'REJECTED' || value === 'CANCELLED' || value === 'EXPIRED' ? 'error' : 'neutral'; }
  select(proposal: Record<string, any>): void { this.service.administratorProposal(String(proposal['public_id'])).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.selected.set({ ...value, requested_role: staffRoleLabel(typeof value['requested_role'] === 'string' ? value['requested_role'] : null) }), error: () => this.error.set('Proposal details could not be loaded.') }); }
  begin(proposal: Record<string, any>, kind: 'approve' | 'reject' | 'cancel'): void { this.reason.set(''); this.action.set({ proposal, kind }); }
  close(): void { if (!this.saving()) this.action.set(null); }
  confirm(): void { const pending = this.action(); if (!pending || (pending.kind !== 'approve' && !this.reason().trim())) return; this.saving.set(true); this.service.administratorProposalAction(String(pending.proposal['public_id']), pending.kind, this.reason().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.saving.set(false); this.action.set(null); this.selected.set({ ...value, requested_role: staffRoleLabel(typeof value['requested_role'] === 'string' ? value['requested_role'] : null) }); this.load(); }, error: () => { this.saving.set(false); this.error.set('The proposal is no longer actionable or could not be updated.'); } }); }
}
