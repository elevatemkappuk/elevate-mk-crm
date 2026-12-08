import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ArrangementScope, ArrangementStatus, SponsorshipArrangement, SponsorshipArrangementQuery } from '../../core/sponsors/sponsors.types';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';

const DEFAULT_QUERY: SponsorshipArrangementQuery = { page: 1, page_size: 25, ordering: '-start' };

function parseQuery(params: import('@angular/router').ParamMap): SponsorshipArrangementQuery {
  const scope = params.get('scope'); const status = params.get('status'); const contributionType = params.get('contribution_type'); const ordering = params.get('ordering'); const pageSize = Number(params.get('page_size'));
  return { q: params.get('q') ?? undefined, scope: ['EVENT', 'EVENT_SERIES', 'ORGANIZATION_WIDE'].includes(scope ?? '') ? scope as SponsorshipArrangementQuery['scope'] : undefined, status: ['DRAFT', 'CONFIRMED', 'TERMINATED', 'CANCELLED'].includes(status ?? '') ? status as SponsorshipArrangementQuery['status'] : undefined, contribution_type: ['FINANCIAL', 'NON_FINANCIAL', 'MIXED'].includes(contributionType ?? '') ? contributionType as SponsorshipArrangementQuery['contribution_type'] : undefined, ordering: ['sponsor', '-sponsor', 'start', '-start', 'created', '-created'].includes(ordering ?? '') ? ordering as SponsorshipArrangementQuery['ordering'] : '-start', page: Math.max(1, Number(params.get('page')) || 1), page_size: [25, 50, 100].includes(pageSize) ? pageSize : 25 };
}

function serializeQuery(query: SponsorshipArrangementQuery): Record<string, string | number | null> { return { q: query.q || null, scope: query.scope || null, status: query.status || null, contribution_type: query.contribution_type || null, ordering: query.ordering === '-start' ? null : query.ordering || null, page: query.page === 1 ? null : query.page || null, page_size: query.page_size === 25 ? null : query.page_size || null }; }

@Component({ selector: 'app-sponsorship-arrangements-page', imports: [CommonModule, RouterLink, StatusBadgeComponent, StateMessageComponent, CrmDrawerComponent, CrmClickableRowDirective], templateUrl: './sponsorship-arrangements-page.component.html', styleUrl: './sponsorship-arrangements-page.component.css' })
export class SponsorshipArrangementsPageComponent {
  private readonly service = inject(SponsorsService); private readonly auth = inject(AuthService); private readonly access = inject(StaffAccessService); private readonly destroyRef = inject(DestroyRef); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly searchChanges = new Subject<string>(); private requestVersion = 0;
  readonly query = signal<SponsorshipArrangementQuery>({ ...DEFAULT_QUERY }); readonly response = signal<{ count: number; next: string | null; previous: string | null; results: SponsorshipArrangement[] } | null>(null); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly advancedFiltersOpen = signal(false);
  readonly canManage = computed(() => this.access.hasCapability('EVENTS_READ') && !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'));
  readonly scopes: Array<{ value: ArrangementScope | ''; label: string }> = [{ value: '', label: 'All scopes' }, { value: 'EVENT', label: 'Event' }, { value: 'EVENT_SERIES', label: 'Event Series' }, { value: 'ORGANIZATION_WIDE', label: 'Organisation-wide' }];
  readonly statuses: Array<{ value: ArrangementStatus | ''; label: string }> = [{ value: '', label: 'All statuses' }, { value: 'DRAFT', label: 'Draft' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'TERMINATED', label: 'Terminated' }, { value: 'CANCELLED', label: 'Cancelled' }];
  readonly orderings: Array<{ value: NonNullable<SponsorshipArrangementQuery['ordering']>; label: string }> = [{ value: '-start', label: 'Latest start' }, { value: 'start', label: 'Earliest start' }, { value: 'sponsor', label: 'Sponsor A–Z' }, { value: '-sponsor', label: 'Sponsor Z–A' }, { value: '-created', label: 'Newest created' }];
  constructor() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const value = parseQuery(params); this.query.set(value); this.load(value); }); this.searchChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(q => this.update({ q: q || undefined })); }
  load(query = this.query()): void { if (!this.access.hasCapability('EVENTS_READ')) { this.loading.set(false); this.response.set(null); this.error.set('You do not have permission to view sponsorship arrangements.'); return; } const version = ++this.requestVersion; this.loading.set(true); this.error.set(null); this.service.arrangements(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion) return; this.response.set(value); this.loading.set(false); }, error: (error: HttpErrorResponse) => { if (version !== this.requestVersion) return; this.response.set(null); this.loading.set(false); this.error.set(error.status === 403 ? 'You do not have permission to view sponsorship arrangements.' : parseApiValidationError(error).summary ?? 'Arrangements could not be loaded.'); } }); }
  update(patch: Partial<SponsorshipArrangementQuery>): void { const next = { ...this.query(), ...patch, page: patch.page ?? 1 }; void this.router.navigate([], { relativeTo: this.route, queryParams: serializeQuery(next), replaceUrl: true }); }
  search(value: string): void { this.searchChanges.next(value.trim()); }
  clearFilters(): void { this.advancedFiltersOpen.set(false); void this.router.navigate([], { relativeTo: this.route, queryParams: serializeQuery(DEFAULT_QUERY), replaceUrl: true }); }
  goToPage(page: number): void { if (page < 1 || page > this.totalPages()) return; this.update({ page }); }
  totalPages(): number { const value = this.response(); return value ? Math.max(1, Math.ceil(value.count / (this.query().page_size ?? 25))) : 1; }
  scopeLabel(scope: ArrangementScope): string { return scope === 'EVENT_SERIES' ? 'Event Series' : scope === 'ORGANIZATION_WIDE' ? 'Organisation-wide' : 'Event'; }
  contributionLabel(value: SponsorshipArrangement['contribution_type']): string { return value === 'NON_FINANCIAL' ? 'Non-financial' : value === 'FINANCIAL' ? 'Financial' : 'Mixed'; }
  statusLabel(value: string): string { return value === 'SCHEDULED' ? 'Scheduled' : value === 'ACTIVE' ? 'Active' : value === 'ENDED' ? 'Ended' : value === 'TERMINATED' ? 'Terminated' : value === 'CANCELLED' ? 'Cancelled' : value === 'DRAFT' ? 'Draft' : 'Unknown'; }
  periodLabel(item: SponsorshipArrangement): string { if (!item.start_date && !item.end_date) return 'Not scheduled'; const start = item.start_date ? this.formatDate(item.start_date) : 'Start not set'; return item.end_date ? `${start} – ${this.formatDate(item.end_date)}` : `${start} – Open-ended`; }
  formatDate(value: string): string { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)); }
  displayName(item: SponsorshipArrangement): string { return item.sponsor?.display_name || item.display_name || 'Sponsor'; }
  initials(item: SponsorshipArrangement): string { return this.displayName(item).split(/\s+/).filter(Boolean).slice(0, 2).map(value => value[0]).join('').toUpperCase(); }
  directoryQueryParams(): Record<string, string | number | null> { return serializeQuery(this.query()); }
  hasActiveFilters(): boolean { const current = this.query(); return !!current.q || !!current.scope || !!current.status || !!current.contribution_type || current.ordering !== '-start' || current.page !== 1 || current.page_size !== 25; }
  activeAdvancedFilterCount(): number { const current = this.query(); return [!!current.contribution_type, current.ordering !== '-start', current.page_size !== 25].filter(Boolean).length; }
  countLabel(): string { const count = this.response()?.count ?? 0; return `${count} arrangement${count === 1 ? '' : 's'}`; }
  pageSize(value: string): void { this.update({ page_size: Number(value) }); }
  statusTone(status: string): StatusBadgeTone { return status === 'CONFIRMED' || status === 'ACTIVE' ? 'success' : status === 'DRAFT' || status === 'SCHEDULED' ? 'info' : status === 'CANCELLED' || status === 'TERMINATED' ? 'archived' : 'warning'; }
}
