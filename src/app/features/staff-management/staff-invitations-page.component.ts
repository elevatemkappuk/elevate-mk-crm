import { CommonModule, DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';

import { StaffInvitationDirectoryQuery, StaffManagementService } from '../../core/staff-management/staff-management.service';
import { StaffInvitationDirectoryRow } from '../../core/staff-management/staff-management.types';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-staff-invitations-page',
  imports: [CommonModule, DatePipe, FormsModule, ConfirmationDialogComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './staff-invitations-page.component.html',
  styleUrl: './staff-invitations-page.component.css',
})
export class StaffInvitationsPageComponent {
  private readonly service = inject(StaffManagementService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly rows = signal<StaffInvitationDirectoryRow[]>([]);
  readonly count = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly queryText = signal('');
  readonly role = signal('');
  readonly status = signal('');
  readonly deliveryStatus = signal('');
  readonly page = signal(1);
  readonly hasNext = signal(false);
  readonly hasPrevious = signal(false);
  readonly action = signal<{ row: StaffInvitationDirectoryRow; kind: 'resend' | 'cancel' } | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);

  constructor() { this.service.refreshRequested?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load()); this.load(); }

  load(): void {
    this.loading.set(true); this.error.set(null);
    const query: StaffInvitationDirectoryQuery = {
      q: this.queryText().trim() || undefined, role: this.role() || undefined, status: this.status() || undefined,
      delivery_status: this.deliveryStatus() || undefined, page: this.page(), page_size: 25,
    };
    this.service.listInvitations(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.rows.set(response.results); this.count.set(response.count); this.hasNext.set(Boolean(response.next)); this.hasPrevious.set(Boolean(response.previous)); this.loading.set(false); },
      error: () => { this.error.set('Staff invitations could not be loaded.'); this.loading.set(false); },
    });
  }

  search(): void { this.page.set(1); this.load(); }
  clear(): void { this.queryText.set(''); this.role.set(''); this.status.set(''); this.deliveryStatus.set(''); this.search(); }
  nextPage(): void { if (this.hasNext()) { this.page.update(value => value + 1); this.load(); } }
  previousPage(): void { if (this.hasPrevious()) { this.page.update(value => Math.max(1, value - 1)); this.load(); } }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  roleLabel(value: string | null): string { return staffRoleLabel(value); }
  statusLabel(value: string): string { return ({ PENDING: 'Pending', ACCEPTED: 'Accepted', EXPIRED: 'Expired', CANCELLED: 'Cancelled', SUPERSEDED: 'Superseded' } as Record<string, string>)[value] ?? value; }
  deliveryLabel(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, letter => letter.toUpperCase()) : 'Not queued'; }
  statusTone(value: string): StatusBadgeTone { return value === 'PENDING' ? 'warning' : value === 'ACCEPTED' ? 'success' : value === 'CANCELLED' || value === 'EXPIRED' ? 'error' : 'neutral'; }
  deliveryTone(value: string | null): StatusBadgeTone { return value === 'SENT' ? 'success' : value === 'FAILED' || value === 'DELIVERY_UNCERTAIN' ? 'error' : value === 'PENDING' || value === 'PROCESSING' ? 'warning' : 'neutral'; }
  begin(row: StaffInvitationDirectoryRow, kind: 'resend' | 'cancel'): void { this.reason.set(''); this.action.set({ row, kind }); }
  closeAction(): void { if (!this.saving()) this.action.set(null); }
  confirm(): void {
    const pending = this.action();
    if (!pending || !this.reason().trim()) return;
    this.saving.set(true); this.error.set(null);
    const request: Observable<unknown> = pending.kind === 'resend' ? this.service.resendInvitation(pending.row.public_id, this.reason().trim()) : this.service.cancelInvitation(pending.row.public_id, this.reason().trim());
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.action.set(null); this.toast.success(pending.kind === 'resend' ? 'Invitation resent' : 'Invitation cancelled', pending.kind === 'resend' ? 'A new invitation email has been queued.' : 'The invitation is no longer actionable.'); this.load(); },
      error: () => { this.saving.set(false); this.error.set('The invitation is no longer actionable or could not be updated.'); },
    });
  }
}
