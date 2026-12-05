import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventSeries, EventTag } from '../../core/events/events.types';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';

@Component({
  selector: 'app-event-series-page',
  imports: [CommonModule, RouterLink, CrmSectionCardComponent, StateMessageComponent],
  templateUrl: './event-series-page.component.html',
  styleUrl: './event-series-page.component.css',
})
export class EventSeriesPageComponent {
  private readonly service = inject(EventsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly series = signal<EventSeries[]>([]);
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly query = signal('');
  readonly status = signal<'all' | 'active' | 'inactive'>('all');
  readonly categoryIds = signal<number[]>([]);
  readonly tagIds = signal<number[]>([]);
  readonly ordering = signal<'name' | '-name' | 'start_at' | '-start_at'>('start_at');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.canRead()) { this.series.set([]); this.categories.set([]); this.tags.set([]); this.loading.set(false); this.error.set(ready ? 'You do not have permission to view Event Series.' : null); }
    });
    this.service.listCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.categories.set(values), error: () => this.categories.set([]) });
    this.service.listTags().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.tags.set(values), error: () => this.tags.set([]) });
    this.load();
  }

  load(): void {
    if (!this.canRead()) {
      this.loading.set(false);
      this.error.set('You do not have permission to view Event Series.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.service.listSeries({ categories: this.categoryIds(), tags: this.tagIds() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { this.series.set(Array.isArray(result) ? result : result.results); this.loading.set(false); },
      error: () => { this.error.set('Event Series could not be loaded right now.'); this.loading.set(false); },
    });
  }

  filteredSeries(): EventSeries[] {
    const text = this.query().trim().toLocaleLowerCase();
    const categoryIds = this.categoryIds(); const tagIds = this.tagIds();
    return this.series().filter(item => (!text || `${item.title} ${item.short_description}`.toLocaleLowerCase().includes(text)) && (this.status() === 'all' || (this.status() === 'active' ? item.is_active : !item.is_active)) && (!categoryIds.length || (item.category !== null && categoryIds.includes(item.category))) && (!tagIds.length || tagIds.every(id => item.tags.includes(id)))).sort((left, right) => this.ordering() === 'name' ? left.title.localeCompare(right.title) : this.ordering() === '-name' ? right.title.localeCompare(left.title) : this.ordering() === '-start_at' ? right.first_start_at.localeCompare(left.first_start_at) : left.first_start_at.localeCompare(right.first_start_at));
  }

  categoryName(id: number | null): string { return id === null ? 'Not assigned' : this.categories().find(value => value.id === id)?.name ?? `Category ${id}`; }
  tagNames(item: EventSeries): string[] { return item.tags.map(id => this.tags().find(value => value.id === id)?.name ?? `Tag ${id}`); }
  toggleCategory(id: number): void { this.categoryIds.update(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]); this.load(); }
  toggleTag(id: number): void { this.tagIds.update(values => values.includes(id) ? values.filter(value => value !== id) : [...values, id]); this.load(); }
  categorySelected(id: number): boolean { return this.categoryIds().includes(id); }
  tagSelected(id: number): boolean { return this.tagIds().includes(id); }
  clearFilters(): void { this.query.set(''); this.status.set('all'); this.categoryIds.set([]); this.tagIds.set([]); this.ordering.set('start_at'); }

  recurrenceLabel(series: EventSeries): string {
    try {
      const rule = JSON.parse(series.recurrence_rule) as { frequency?: string; interval?: number };
      const frequency = rule.frequency === 'ANNUALLY' ? 'year' : rule.frequency === 'MONTHLY' ? 'month' : 'week';
      return `Every ${rule.interval || 1} ${frequency}${rule.interval === 1 ? '' : 's'}`;
    } catch {
      return 'Recurrence rule unavailable';
    }
  }
}
