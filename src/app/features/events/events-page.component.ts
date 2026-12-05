import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventDirectoryQuery, EventOrdering, EventPageSize, EventRecord, EventStatus, EventTag, PaginatedEvents } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { EventWriteDrawerComponent } from './event-write-drawer.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';

@Component({
  selector: 'app-events-page',
  imports: [CommonModule, RouterLink, CrmDrawerComponent, StateMessageComponent, StatusBadgeComponent, EventWriteDrawerComponent, CrmClickableRowDirective],
  templateUrl: './events-page.component.html',
  styleUrl: './events-page.component.css',
})
export class EventsPageComponent {
  private readonly service = inject(EventsService);
  private readonly router = inject(Router);
  readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly response = signal<PaginatedEvents | null>(null);
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly query = signal<EventDirectoryQuery>({ q: '', status: '', publication_status: '', format: '', visibility: '', category: null, categories: [], tags: [], series: null, from_date: '', to_date: '', ordering: 'start_at', page: 1, page_size: 25 });
  readonly pageSizes: EventPageSize[] = [25, 50, 100];
  readonly orderingOptions: Array<{ label: string; value: EventOrdering }> = [
    { label: 'Upcoming first', value: 'start_at' }, { label: 'Latest first', value: '-start_at' },
    { label: 'Name A-Z', value: 'name' }, { label: 'Name Z-A', value: '-name' },
    { label: 'Recently updated', value: '-updated_at' },
  ];
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly filtersOpen = signal(false);
  readonly createOpen = signal(false);
  private requestVersion = 0;
  private catalogueRequestVersion = 0;
  private accessRecoveryPending = false;

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');

  constructor() {
    effect(() => {
      const accessReady = this.access.status() === 'ready';
      if (!accessReady || !this.canRead()) {
        this.accessRecoveryPending = true;
        this.requestVersion += 1;
        this.catalogueRequestVersion += 1;
        this.response.set(null);
        this.categories.set([]);
        this.tags.set([]);
        this.filtersOpen.set(false);
        this.createOpen.set(false);
        this.loading.set(false);
        this.error.set(accessReady ? 'You do not have permission to view Events.' : null);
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
      this.error.set('You do not have permission to view Events.');
      return;
    }
    const requestVersion = ++this.requestVersion;
    this.loading.set(true);
    this.error.set(null);
    this.service.list(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.response.set(Array.isArray(result) ? { count: result.length, next: null, previous: null, results: result } : result); this.loading.set(false); },
      error: () => { if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set('Events could not be loaded right now.'); this.loading.set(false); },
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

  events(): EventRecord[] { return this.response()?.results ?? []; }
  totalPages(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  update(patch: Partial<EventDirectoryQuery>): void { this.query.update(current => ({ ...current, ...patch, page: 1 })); this.load(); }
  clear(): void { this.query.set({ q: '', status: '', publication_status: '', format: '', visibility: '', category: null, categories: [], tags: [], series: null, from_date: '', to_date: '', ordering: 'start_at', page: 1, page_size: 25 }); this.filtersOpen.set(false); this.load(); }
  goToPage(page: number): void { if (page < 1 || page > this.totalPages()) return; this.query.update(current => ({ ...current, page })); this.load(); }
  parsePageSize(value: string): EventPageSize { const size = Number(value); return ([25, 50, 100] as number[]).includes(size) ? size as EventPageSize : 25; }
  parseCategoryId(value: string): number | null { const id = Number(value); return Number.isInteger(id) && id > 0 ? id : null; }
  parseIds(event: Event): number[] { return Array.from((event.target as HTMLSelectElement).selectedOptions).map(option => Number(option.value)).filter(id => Number.isInteger(id) && id > 0); }
  hasPrevious(): boolean { return !!this.response()?.previous; }
  hasNext(): boolean { return !!this.response()?.next; }
  trackEvent(_: number, event: EventRecord): number { return event.id; }
  activeFilterCount(): number {
    const current = this.query();
    return [current.q, current.status, current.publication_status, current.format, current.visibility, current.from_date, current.to_date, current.category, current.series].filter(value => value !== '' && value !== null).length + (current.categories?.length ?? 0) + (current.tags?.length ?? 0);
  }

  hasActiveFilters(): boolean { return this.activeFilterCount() > 0; }
  openCreate(): void { if (this.canCreate()) this.createOpen.set(true); }
  closeCreate(): void { this.createOpen.set(false); }
  created(event: EventRecord): void { this.createOpen.set(false); this.load(); void this.router.navigate(['/events', event.id]); }

  statusLabel(status: EventStatus): string {
    return { SCHEDULED: 'Scheduled', POSTPONED: 'Postponed', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }[status];
  }

  statusTone(status: EventStatus): StatusBadgeTone {
    return ({ SCHEDULED: 'info', POSTPONED: 'warning', COMPLETED: 'success', CANCELLED: 'error' } as Record<EventStatus, StatusBadgeTone>)[status];
  }

  publicationLabel(status: EventRecord['publication_status']): string {
    return { UNPUBLISHED: 'Unpublished', SCHEDULED: 'Scheduled', PUBLISHED: 'Published' }[status];
  }

  publicationTone(status: EventRecord['publication_status']): StatusBadgeTone {
    return ({ UNPUBLISHED: 'muted', SCHEDULED: 'warning', PUBLISHED: 'success' } as Record<EventRecord['publication_status'], StatusBadgeTone>)[status];
  }

  formatLabel(format: EventRecord['format']): string { return format === 'ONLINE' ? 'Online' : 'In person'; }
  visibilityLabel(visibility: EventRecord['visibility']): string { return visibility === 'MEMBERS_ONLY' ? 'Members only' : visibility === 'INVITATION_ONLY' ? 'Invitation only' : 'Public'; }
}
