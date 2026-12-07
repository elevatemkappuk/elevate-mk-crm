import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ArrangementScope, ArrangementStatus, SponsorshipArrangement, SponsorshipArrangementQuery } from '../../core/sponsors/sponsors.types';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-sponsorship-arrangements-page',
  imports: [CommonModule, RouterLink, StatusBadgeComponent],
  templateUrl: './sponsorship-arrangements-page.component.html',
  styleUrl: './sponsorship-arrangements-page.component.css',
})
export class SponsorshipArrangementsPageComponent {
  private readonly service = inject(SponsorsService);
  private readonly auth = inject(AuthService);
  private readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly query = signal<SponsorshipArrangementQuery>({ page: 1, page_size: 25, ordering: '-start' });
  readonly response = signal<{ count: number; next: string | null; previous: string | null; results: SponsorshipArrangement[] } | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly canManage = computed(() => this.access.hasCapability('EVENTS_READ') && !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'));
  readonly scopes: Array<{ value: ArrangementScope | ''; label: string }> = [
    { value: '', label: 'All scopes' }, { value: 'EVENT', label: 'Event' }, { value: 'EVENT_SERIES', label: 'Event Series' }, { value: 'ORGANIZATION_WIDE', label: 'Organization-wide' },
  ];
  readonly statuses: Array<{ value: ArrangementStatus | ''; label: string }> = [
    { value: '', label: 'All persisted statuses' }, { value: 'DRAFT', label: 'Draft' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'TERMINATED', label: 'Terminated' }, { value: 'CANCELLED', label: 'Cancelled' },
  ];

  constructor() { this.load(); }

  load(): void {
    if (!this.access.hasCapability('EVENTS_READ')) { this.loading.set(false); this.response.set(null); this.error.set('You do not have permission to view sponsorship arrangements.'); return; }
    this.loading.set(true); this.error.set(null);
    this.service.arrangements(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.response.set(value); this.loading.set(false); },
      error: (error: HttpErrorResponse) => { this.response.set(null); this.loading.set(false); this.error.set(error.status === 403 ? 'You do not have permission to view sponsorship arrangements.' : parseApiValidationError(error).summary ?? 'Arrangements could not be loaded.'); },
    });
  }

  update(field: keyof SponsorshipArrangementQuery, value: string): void {
    const numeric = ['page_size', 'sponsor_id', 'event_id', 'event_series_id'].includes(field) ? (value ? Number(value) : undefined) : value;
    this.query.update(current => ({ ...current, [field]: numeric, page: 1 })); this.load();
  }
  updateSearch(value: string): void { this.query.update(current => ({ ...current, q: value, page: 1 })); }
  submitSearch(): void { this.load(); }
  goToPage(page: number): void { if (page < 1 || page === this.query().page) return; this.query.update(current => ({ ...current, page })); this.load(); }
  totalPages(): number { const value = this.response(); return value ? Math.max(1, Math.ceil(value.count / (this.query().page_size ?? 25))) : 1; }
  scopeLabel(scope: ArrangementScope): string { return scope === 'EVENT_SERIES' ? 'Event Series' : scope === 'ORGANIZATION_WIDE' ? 'Organization-wide' : 'Event'; }
  statusTone(status: string): StatusBadgeTone { return status === 'CONFIRMED' || status === 'ACTIVE' ? 'success' : status === 'DRAFT' || status === 'SCHEDULED' ? 'info' : status === 'CANCELLED' || status === 'TERMINATED' ? 'archived' : 'warning'; }
}
