import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { canManagePeople } from '../../core/auth/auth-access';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorClassification, SponsorDirectoryQuery, SponsorOrdering, SponsorPageSize } from '../../core/sponsors/sponsors.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';
import { SponsorWritePageComponent } from './sponsor-write-page.component';

const DEFAULT_QUERY: SponsorDirectoryQuery = { q: '', sponsor_type: '', classification: '', lifecycle: 'active', ordering: 'name', page: 1, page_size: 25 };

function parseQuery(params: import('@angular/router').ParamMap): SponsorDirectoryQuery {
  const sponsorType = params.get('sponsor_type'); const classification = params.get('classification'); const lifecycle = params.get('lifecycle'); const ordering = params.get('ordering'); const pageSize = Number(params.get('page_size'));
  return { q: params.get('q') ?? '', sponsor_type: sponsorType === 'ORGANIZATION' || sponsorType === 'INDIVIDUAL' ? sponsorType : '', classification: ['CURRENT', 'UPCOMING', 'FORMER', 'PROSPECTIVE'].includes(classification ?? '') ? classification as SponsorClassification : '', lifecycle: lifecycle === 'archived' || lifecycle === 'all' ? lifecycle : 'active', ordering: ['name', '-name', 'created', '-created'].includes(ordering ?? '') ? ordering as SponsorOrdering : 'name', page: Math.max(1, Number(params.get('page')) || 1), page_size: [25, 50, 100].includes(pageSize) ? pageSize as SponsorPageSize : 25 };
}

function serializeQuery(query: SponsorDirectoryQuery): Record<string, string | number | null> { return { q: query.q || null, sponsor_type: query.sponsor_type || null, classification: query.classification || null, lifecycle: query.lifecycle === 'active' ? null : query.lifecycle, ordering: query.ordering === 'name' ? null : query.ordering, page: query.page === 1 ? null : query.page, page_size: query.page_size === 25 ? null : query.page_size }; }

@Component({ selector: 'app-sponsors-page', imports: [CommonModule, StateMessageComponent, StatusBadgeComponent, SponsorWritePageComponent, CrmDrawerComponent, CrmClickableRowDirective], templateUrl: './sponsors-page.component.html', styleUrl: './sponsors-page.component.css' })
export class SponsorsPageComponent {
  private readonly sponsors = inject(SponsorsService); private readonly auth = inject(AuthService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly destroyRef = inject(DestroyRef); private readonly searchChanges = new Subject<string>(); private requestVersion = 0;
  readonly query = signal<SponsorDirectoryQuery>({ ...DEFAULT_QUERY }); readonly response = signal<{ count: number; next: string | null; previous: string | null; results: Sponsor[] } | null>(null); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly advancedFiltersOpen = signal(false); readonly writeDrawerOpen = signal(false); readonly editingId = signal<number | null>(null); readonly canManage = computed(() => canManagePeople(this.auth.currentUser()));
  readonly classifications: { label: string; value: SponsorClassification | '' }[] = [{ label: 'All classifications', value: '' }, { label: 'Current', value: 'CURRENT' }, { label: 'Upcoming', value: 'UPCOMING' }, { label: 'Former', value: 'FORMER' }, { label: 'Prospective', value: 'PROSPECTIVE' }];
  readonly orderings: { label: string; value: SponsorOrdering }[] = [{ label: 'Name A–Z', value: 'name' }, { label: 'Name Z–A', value: '-name' }, { label: 'Oldest created', value: 'created' }, { label: 'Recently created', value: '-created' }];
  readonly classificationTones: Record<SponsorClassification, StatusBadgeTone> = { CURRENT: 'success', UPCOMING: 'info', FORMER: 'warning', PROSPECTIVE: 'neutral' };
  constructor() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const value = parseQuery(params); this.query.set(value); this.load(value); }); this.searchChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(q => this.update({ q })); }
  load(query = this.query()): void { const version = ++this.requestVersion; this.loading.set(true); this.error.set(null); this.sponsors.list(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion) return; this.response.set(value); this.loading.set(false); }, error: (error: HttpErrorResponse) => { if (version !== this.requestVersion) return; this.response.set(null); this.loading.set(false); this.error.set(error.status >= 500 ? 'Sponsors could not be loaded right now.' : 'Sponsors could not be loaded for this request.'); } }); }
  search(value: string): void { this.searchChanges.next(value.trim()); }
  update(patch: Partial<SponsorDirectoryQuery>): void { const next = { ...this.query(), ...patch, page: patch.page ?? 1 }; void this.router.navigate([], { relativeTo: this.route, queryParams: serializeQuery(next), replaceUrl: true }); }
  clearFilters(): void { this.advancedFiltersOpen.set(false); void this.router.navigate([], { relativeTo: this.route, queryParams: serializeQuery(DEFAULT_QUERY), replaceUrl: true }); }
  hasActiveFilters(): boolean { const current = this.query(); return current.q !== '' || current.sponsor_type !== '' || current.classification !== '' || current.lifecycle !== 'active' || current.ordering !== 'name' || current.page !== 1 || current.page_size !== 25; }
  activeAdvancedFilterCount(): number { const current = this.query(); return [current.lifecycle !== 'active', current.ordering !== 'name', current.page_size !== 25].filter(Boolean).length; }
  go(page: number): void { if (page < 1 || page > this.pageCount()) return; this.update({ page }); }
  pageCount(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  pageSize(value: string): void { this.update({ page_size: Number(value) as SponsorPageSize }); }
  countLabel(): string { const count = this.response()?.count ?? 0; return `${count} sponsor${count === 1 ? '' : 's'}`; }
  displayName(sponsor: Sponsor): string { return sponsor.display_name || sponsor.organization_name || `${sponsor.first_name} ${sponsor.last_name}`.trim(); }
  initials(sponsor: Sponsor): string { return this.displayName(sponsor).split(/\s+/).filter(Boolean).slice(0, 2).map(value => value[0]).join('').toUpperCase(); }
  classificationLabel(value: SponsorClassification): string { return value[0] + value.slice(1).toLowerCase(); }
  openCreate(): void { this.editingId.set(null); this.writeDrawerOpen.set(true); }
  closeWriteDrawer(): void { this.writeDrawerOpen.set(false); this.editingId.set(null); }
  directoryQueryParams(): ReturnType<typeof serializeQuery> { return serializeQuery(this.query()); }
}
