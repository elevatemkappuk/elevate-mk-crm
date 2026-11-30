import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventRecord, EventStatus } from '../../core/events/events.types';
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
  readonly events = signal<EventRecord[]>([]);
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
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: events => { this.events.set(events); this.loading.set(false); },
      error: () => { this.error.set('Events could not be loaded right now.'); this.loading.set(false); },
    });
  }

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
