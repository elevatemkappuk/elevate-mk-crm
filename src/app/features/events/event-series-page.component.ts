import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventSeries } from '../../core/events/events.types';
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
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');

  constructor() { this.load(); }

  load(): void {
    if (!this.canRead()) {
      this.loading.set(false);
      this.error.set('You do not have permission to view Event Series.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.service.listSeries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: series => { this.series.set(series); this.loading.set(false); },
      error: () => { this.error.set('Event Series could not be loaded right now.'); this.loading.set(false); },
    });
  }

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
