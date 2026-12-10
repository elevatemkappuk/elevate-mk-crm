import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventPageSize, EventSeries, EventTag, PaginatedEventSeries } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';
import { formatSeriesDateTime, formatSeriesRecurrence } from './event-series-formatting';
import { EventSeriesWriteDrawerComponent } from './event-series-write-drawer.component';

@Component({
  selector: 'app-event-series-page',
  imports: [CommonModule, RouterLink, CrmDrawerComponent, StateMessageComponent, StatusBadgeComponent, CrmClickableRowDirective, EventSeriesWriteDrawerComponent],
  templateUrl: './event-series-page.component.html',
  styleUrl: './event-series-page.component.css',
})
export class EventSeriesPageComponent {
  private readonly service = inject(EventsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly series = signal<EventSeries[]>([]);
  readonly response = signal<PaginatedEventSeries | null>(null);
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly categoryIds = signal<number[]>([]);
  readonly tagIds = signal<number[]>([]);
  readonly filtersOpen = signal(false);
  readonly createDrawerOpen = signal(false);
  readonly categorySearch = signal('');
  readonly tagSearch = signal('');
  readonly pendingCategoryIds = signal<number[]>([]);
  readonly pendingTagIds = signal<number[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly pageSize = signal<EventPageSize>(25);
  readonly pageSizes: EventPageSize[] = [25, 50, 100];
  private requestVersion = 0;
  private catalogueRequestVersion = 0;
  private accessRecoveryPending = false;

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.canRead()) {
        this.accessRecoveryPending = true;
        this.requestVersion += 1;
        this.catalogueRequestVersion += 1;
        this.series.set([]); this.response.set(null); this.categories.set([]); this.tags.set([]);
        this.filtersOpen.set(false); this.loading.set(false);
        this.error.set(ready ? 'You do not have permission to view Event Series.' : null);
      } else if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => { this.loadCatalogues(); this.load(); });
      }
    });
    this.loadCatalogues();
    this.load();
  }

  load(): void {
    if (!this.canRead()) {
      this.loading.set(false);
      this.error.set('You do not have permission to view Event Series.');
      return;
    }
    const requestVersion = ++this.requestVersion;
    this.loading.set(true);
    this.error.set(null);
    this.service.listSeries({ categories: this.categoryIds(), tags: this.tagIds(), page: this.page(), page_size: this.pageSize() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return;
        const response = Array.isArray(result) ? { count: result.length, next: null, previous: null, results: result } : result;
        this.response.set(response); this.series.set(response.results); this.loading.set(false);
      },
      error: () => { if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set('Event Series could not be loaded right now.'); this.loading.set(false); },
    });
  }

  private loadCatalogues(): void {
    const version = ++this.catalogueRequestVersion;
    this.service.listCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => { if (version === this.catalogueRequestVersion && this.canRead() && this.access.status() === 'ready') this.categories.set(values); },
      error: () => { if (version === this.catalogueRequestVersion && this.canRead() && this.access.status() === 'ready') this.categories.set([]); },
    });
    this.service.listTags().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => { if (version === this.catalogueRequestVersion && this.canRead() && this.access.status() === 'ready') this.tags.set(values); },
      error: () => { if (version === this.catalogueRequestVersion && this.canRead() && this.access.status() === 'ready') this.tags.set([]); },
    });
  }

  filteredSeries(): EventSeries[] { return this.series(); }

  filteredCategories(): EventCategory[] { const search = this.categorySearch().trim().toLocaleLowerCase(); return this.categories().filter(item => !search || item.name.toLocaleLowerCase().includes(search)); }
  filteredTags(): EventTag[] { const search = this.tagSearch().trim().toLocaleLowerCase(); return this.tags().filter(item => !search || item.name.toLocaleLowerCase().includes(search)); }
  activeFilterCount(): number { return this.categoryIds().length + this.tagIds().length; }
  hasActiveFilters(): boolean { return this.activeFilterCount() > 0; }
  openFilters(): void { this.pendingCategoryIds.set([...this.categoryIds()]); this.pendingTagIds.set([...this.tagIds()]); this.categorySearch.set(''); this.tagSearch.set(''); this.filtersOpen.set(true); }
  applyFilters(): void { this.categoryIds.set([...this.pendingCategoryIds()]); this.tagIds.set([...this.pendingTagIds()]); this.page.set(1); this.filtersOpen.set(false); this.load(); }
  clearClassificationFilters(): void { this.pendingCategoryIds.set([]); this.pendingTagIds.set([]); }
  togglePendingCategory(id: number): void { this.pendingCategoryIds.update(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]); }
  togglePendingTag(id: number): void { this.pendingTagIds.update(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]); }
  pendingCategorySelected(id: number): boolean { return this.pendingCategoryIds().includes(id); }
  pendingTagSelected(id: number): boolean { return this.pendingTagIds().includes(id); }

  categoryName(id: number | null): string { return id === null ? 'Not assigned' : this.categories().find(value => value.id === id)?.name ?? `Category ${id}`; }
  tagNames(item: EventSeries): string[] { return (item.tags ?? []).map(id => this.tags().find(value => value.id === id)?.name ?? `Tag ${id}`); }
  clearFilters(): void { this.categoryIds.set([]); this.tagIds.set([]); this.page.set(1); this.filtersOpen.set(false); this.load(); }
  totalPages(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.pageSize())); }
  hasPreviousPage(): boolean { return !!this.response()?.previous; }
  hasNextPage(): boolean { return !!this.response()?.next; }
  goToPage(page: number): void { const target = Math.min(Math.max(1, page), this.totalPages()); if (target === this.page()) return; this.page.set(target); this.load(); }
  updatePageSize(value: string): void { const size = Number(value) as EventPageSize; if (!this.pageSizes.includes(size)) return; this.pageSize.set(size); this.page.set(1); this.load(); }

  recurrenceLabel(series: EventSeries): string {
    try {
      const rule = JSON.parse(series.recurrence_rule) as { frequency?: string; interval?: number };
      return formatSeriesRecurrence(rule.interval, rule.frequency);
    } catch {
      return 'Recurrence rule unavailable';
    }
  }

  firstOccurrence(series: EventSeries): ReturnType<typeof formatSeriesDateTime> { return formatSeriesDateTime(series.first_start_at, series.timezone); }
  generationLabel(series: EventSeries): string { if (series.generation_mode !== 'FINITE') return 'Rolling horizon'; const display = formatSeriesDateTime(series.generation_until, series.timezone); return display ? `Until ${display.date.replace(/^[A-Za-z]+, /, '')}` : 'Not set'; }
  statusTone(series: EventSeries): StatusBadgeTone { return series.is_active ? 'success' : 'muted'; }
  openCreate(): void { if (this.canManage()) this.createDrawerOpen.set(true); }
  closeCreate(): void { this.createDrawerOpen.set(false); }
  seriesCreated(series: EventSeries): void { this.createDrawerOpen.set(false); this.load(); void this.router.navigate(['/event-series', series.id]); }
}
