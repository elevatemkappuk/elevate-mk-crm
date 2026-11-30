import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventRecord } from '../../core/events/events.types';

@Component({
  selector: 'app-events-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './events-page.component.html',
  styleUrl: './events-page.component.css',
})
export class EventsPageComponent {
  private readonly service = inject(EventsService);
  private readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly events = signal<EventRecord[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');

  constructor() { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: events => { this.events.set(events); this.loading.set(false); },
      error: () => { this.error.set('Events could not be loaded right now.'); this.loading.set(false); },
    });
  }
}
