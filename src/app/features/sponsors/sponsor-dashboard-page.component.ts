import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { canManagePeople } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorDashboardService } from '../../core/sponsors/sponsor-dashboard.service';
import { SponsorDashboardData, SponsorDashboardFilters, SponsorDashboardPeriod } from '../../core/sponsors/sponsor-dashboard.types';
import { SponsorWritePageComponent } from './sponsor-write-page.component';
import { formatGbp } from '../../shared/ui/crm-currency-format';

const DEFAULT_FILTERS: SponsorDashboardFilters = { period: 'current_year', year: null, start_date: '', end_date: '' };

@Component({
  selector: 'app-sponsor-dashboard-page',
  imports: [CommonModule, RouterLink, SponsorWritePageComponent],
  templateUrl: './sponsor-dashboard-page.component.html',
  styleUrl: './sponsor-dashboard-page.component.css',
})
export class SponsorDashboardPageComponent {
  private readonly dashboard = inject(SponsorDashboardService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private requestEpoch = 0;

  readonly filters = signal<SponsorDashboardFilters>({ ...DEFAULT_FILTERS });
  readonly data = signal<SponsorDashboardData | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly permissionDenied = computed(() => !this.access.hasCapability('EVENTS_READ'));
  readonly canManage = computed(() => canManagePeople(this.auth.currentUser()));
  readonly addDrawerOpen = signal(false);
  readonly periods: Array<{ value: SponsorDashboardPeriod; label: string }> = [
    { value: 'current_year', label: 'Current year' }, { value: 'selected_year', label: 'Selected year' },
    { value: 'all', label: 'All time' }, { value: 'custom', label: 'Custom range' },
  ];

  constructor() {
    effect(() => {
      const accessState = this.access.state();
      if (this.data() && (accessState.status !== 'ready' || !this.access.hasCapability('EVENTS_READ'))) {
        this.requestEpoch += 1;
        this.data.set(null);
        this.addDrawerOpen.set(false);
        this.loading.set(false);
        this.error.set('Sponsor dashboard access is no longer available.');
      }
    });
    this.load();
  }

  openAddDrawer(): void { this.addDrawerOpen.set(true); }
  closeAddDrawer(): void { this.addDrawerOpen.set(false); }

  load(): void {
    const epoch = ++this.requestEpoch;
    this.error.set(null);
    if (this.permissionDenied()) {
      this.data.set(null); this.loading.set(false); this.error.set('You do not have permission to view Sponsor dashboard data.'); return;
    }
    if (this.filters().period === 'selected_year' && !this.filters().year) {
      this.data.set(null); this.loading.set(false); this.error.set('Choose a year for the selected-year report.'); return;
    }
    if (this.filters().period === 'custom' && (!this.filters().start_date || !this.filters().end_date)) {
      this.data.set(null); this.loading.set(false); this.error.set('Choose both dates for a custom reporting range.'); return;
    }
    this.loading.set(true);
    this.dashboard.load(this.filters()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        if (epoch !== this.requestEpoch || !this.access.hasCapability('EVENTS_READ')) {
          if (!this.access.hasCapability('EVENTS_READ')) {
            this.data.set(null);
            this.loading.set(false);
            this.error.set('Sponsor dashboard access is no longer available.');
          }
          return;
        }
        this.data.set(value); this.loading.set(false);
      },
      error: (response: HttpErrorResponse) => {
        if (epoch !== this.requestEpoch) return;
        this.data.set(null); this.loading.set(false);
        const parsed = parseApiValidationError(response);
        this.error.set(response.status === 403 ? 'You do not have permission to view Sponsor dashboard data.' : parsed.summary ?? 'Sponsor dashboard data could not be loaded.');
      },
    });
  }

  updatePeriod(value: SponsorDashboardPeriod): void {
    this.filters.update(current => ({ ...current, period: value, year: value === 'selected_year' ? (current.year ?? new Date().getFullYear()) : current.year }));
    if (value !== 'custom') this.load();
  }
  updateYear(value: string): void { this.filters.update(current => ({ ...current, year: value ? Number(value) : null })); if (value && this.filters().period === 'selected_year') this.load(); }
  updateDate(key: 'start_date' | 'end_date', value: string): void { this.filters.update(current => ({ ...current, [key]: value })); }
  submit(): void { this.load(); }
  clearFilters(): void { this.filters.set({ ...DEFAULT_FILTERS }); this.load(); }
  money(value: string | null | undefined): string { return formatGbp(value); }
  count(value: string, items: Array<{ value: string; count: number }> | null): number { return items?.find(item => item.value === value)?.count ?? 0; }
  statusLabel(value: string): string {
    const labels: Record<string, string> = {
      DRAFT: 'Draft', CONFIRMED: 'Confirmed', TERMINATED: 'Terminated', CANCELLED: 'Cancelled',
      AGREED: 'Agreed', PARTIALLY_FULFILLED: 'Partially fulfilled', FULFILLED: 'Fulfilled', NOT_FULFILLED: 'Not fulfilled',
    };
    return labels[value] ?? value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, letter => letter.toUpperCase());
  }
  formatDate(value: string | null): string {
    if (!value) return '';
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
  }
  periodLabel(): string {
    const filter = this.filters();
    if (filter.period === 'current_year') return 'Current year';
    if (filter.period === 'selected_year') return `${filter.year ?? 'Selected'} year`;
    if (filter.period === 'all') return 'All time';
    return 'Custom date range';
  }
  proportion(value: number, items: Array<{ value: string; count: number }>): number {
    const total = items.reduce((sum, item) => sum + item.count, 0);
    return total ? Math.round((value / total) * 100) : 0;
  }
}
