import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StaffManagementService, StaffDirectoryQuery } from '../../core/staff-management/staff-management.service';
import { StaffDirectoryRow } from '../../core/staff-management/staff-management.types';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-staff-directory-page',
  imports: [CommonModule, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './staff-directory-page.component.html',
  styleUrl: './staff-directory-page.component.css',
})
export class StaffDirectoryPageComponent {
  private readonly service = inject(StaffManagementService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryChanges = new Subject<StaffDirectoryQuery>();
  readonly rows = signal<StaffDirectoryRow[]>([]);
  readonly count = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly query = signal<StaffDirectoryQuery>({ page: 1, page_size: 25, ordering: 'name' });
  readonly page = signal(1);
  readonly hasNext = signal(false);
  readonly hasPrevious = signal(false);

  constructor() {
    this.queryChanges.pipe(
      debounceTime(250), distinctUntilChanged((left, right) => JSON.stringify(left) === JSON.stringify(right)),
      tap(() => { this.loading.set(true); this.error.set(null); }),
      switchMap(query => this.service.list(query).pipe(catchError(() => { this.error.set('Staff directory could not be loaded.'); return of(null); }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(response => {
      this.loading.set(false);
      if (!response) return;
      this.rows.set(response.results); this.count.set(response.count);
      this.hasNext.set(Boolean(response.next)); this.hasPrevious.set(Boolean(response.previous));
      this.page.set(this.query().page ?? 1);
    });
    this.service.refreshRequested.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
    this.load();
  }

  update(key: keyof StaffDirectoryQuery, value: string): void {
    this.query.update(query => ({ ...query, [key]: value || undefined, page: 1 }));
    this.load();
  }

  clear(): void { this.query.set({ page: 1, page_size: 25, ordering: 'name' }); this.load(); }
  nextPage(): void { if (this.hasNext()) { this.query.update(q => ({ ...q, page: (q.page ?? 1) + 1 })); this.load(); } }
  previousPage(): void { if (this.hasPrevious()) { this.query.update(q => ({ ...q, page: Math.max(1, (q.page ?? 1) - 1) })); this.load(); } }
  retry(): void { this.load(); }
  load(): void { this.queryChanges.next(this.query()); }

  tone(row: StaffDirectoryRow): StatusBadgeTone {
    if (row.staff_access_state === 'ACTIVE' && row.account_state === 'ACTIVE') return 'success';
    if (row.staff_access_state === 'DISABLED' || row.account_state === 'DISABLED') return 'error';
    if (['EXPIRED', 'CANCELLED'].includes(row.staff_access_state)) return 'error';
    if (['AWAITING_APPROVAL', 'PENDING_INVITATION'].includes(row.staff_access_state)) return 'warning';
    return 'neutral';
  }

  stateLabel(row: StaffDirectoryRow): string {
    if (row.staff_access_state === 'ACTIVE' && row.account_state === 'DISABLED') return 'Unavailable — account disabled';
    return ({
      ACTIVE: 'Active',
      AWAITING_APPROVAL: 'Awaiting approval',
      PENDING_INVITATION: 'Pending invitation',
      EXPIRED: 'Expired invitation',
      CANCELLED: 'Cancelled invitation',
      FORMER: 'Former staff',
      NO_ACCESS: 'No active access',
      DISABLED: 'Disabled',
    } as Record<string, string>)[row.staff_access_state] ?? 'No active access';
  }

  roleLabel(role: string | null): string { return staffRoleLabel(role); }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  canOpen(row: StaffDirectoryRow): boolean { return row.user_id !== null; }
  openRow(row: StaffDirectoryRow): void { if (this.canOpen(row)) this.router.navigate(['/staff-management', row.user_id]); }
  activateRow(event: KeyboardEvent, row: StaffDirectoryRow): void {
    if (!this.canOpen(row) || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    this.openRow(row);
  }
  accountLabel(state: string | null): string { return state === 'ACTIVE' ? 'Active' : state === 'PENDING_ACTIVATION' ? 'Pending activation' : state === 'DISABLED' ? 'Disabled' : 'Not provisioned'; }
  accountTone(state: string | null): StatusBadgeTone { return state === 'ACTIVE' ? 'success' : state === 'PENDING_ACTIVATION' ? 'warning' : state === 'DISABLED' ? 'error' : 'neutral'; }
}
