import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventDirectoryQuery, EventOrdering, EventPageSize, EventRecord, EventStatus, PaginatedEvents } from '../../core/events/events.types';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-events-page',
  imports: [CommonModule, RouterLink, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './events-page.component.html',
  styleUrl: './events-page.component.css',
})
export class EventsPageComponent {
  private readonly service = inject(EventsService);
  readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly response = signal<PaginatedEvents | null>(null);
  readonly query = signal<EventDirectoryQuery>({ q: '', status: '', publication_status: '', format: '', visibility: '', category: null, series: null, from_date: '', to_date: '', ordering: '-start_at', page: 1, page_size: 25 });
  readonly pageSizes: EventPageSize[] = [25, 50, 100];
  readonly orderingOptions: Array<{ label: string; value: EventOrdering }> = [
    { label: 'Upcoming first', value: '-start_at' }, { label: 'Oldest first', value: 'start_at' },
    { label: 'Name A-Z', value: 'name' }, { label: 'Name Z-A', value: '-name' },
    { label: 'Recently updated', value: '-updated_at' },
  ];
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');

  constructor() { this.load(); }

  load(): void {
    if (!this.canRead()) {
      this.loading.set(false);
      this.error.set('You do not have permission to view Events.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.service.list(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { this.response.set(Array.isArray(result) ? { count: result.length, next: null, previous: null, results: result } : result); this.loading.set(false); },
      error: () => { this.error.set('Events could not be loaded right now.'); this.loading.set(false); },
    });
  }

  events(): EventRecord[] { return this.response()?.results ?? []; }
  totalPages(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  update(patch: Partial<EventDirectoryQuery>): void { this.query.update(current => ({ ...current, ...patch, page: 1 })); this.load(); }
  clear(): void { this.query.set({ q: '', status: '', publication_status: '', format: '', visibility: '', category: null, series: null, from_date: '', to_date: '', ordering: '-start_at', page: 1, page_size: 25 }); this.load(); }
  goToPage(page: number): void { if (page < 1 || page > this.totalPages()) return; this.query.update(current => ({ ...current, page })); this.load(); }
  parsePageSize(value: string): EventPageSize { const size = Number(value); return ([25, 50, 100] as number[]).includes(size) ? size as EventPageSize : 25; }
  hasPrevious(): boolean { return !!this.response()?.previous; }
  hasNext(): boolean { return !!this.response()?.next; }
  trackEvent(_: number, event: EventRecord): number { return event.id; }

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
}
