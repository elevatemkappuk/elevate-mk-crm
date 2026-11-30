import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventRecord } from '../../core/events/events.types';

@Component({ selector: 'app-event-detail-page', imports: [CommonModule, RouterLink], templateUrl: './event-detail-page.component.html', styleUrl: './event-detail-page.component.css' })
export class EventDetailPageComponent {
  private readonly service = inject(EventsService); private readonly route = inject(ActivatedRoute); private readonly access = inject(StaffAccessService); private readonly destroyRef = inject(DestroyRef);
  readonly event = signal<EventRecord | null>(null); readonly error = signal<string | null>(null); readonly saving = signal(false);
  readonly canEdit = () => this.access.hasCapability('EVENTS_EDIT'); readonly canPublish = () => this.access.hasCapability('EVENTS_PUBLISH');
  private readonly id = Number(this.route.snapshot.paramMap.get('id'));
  constructor() { this.load(); }
  load(): void { this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => this.event.set(value), error: () => this.error.set('The event could not be loaded.') }); }
  transition(action: 'publish' | 'unpublish' | 'archive' | 'restore'): void { if (this.saving()) return; this.saving.set(true); this.service.transition(this.id, action).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.event.set(value); this.saving.set(false); }, error: () => { this.error.set('The lifecycle action could not be completed.'); this.saving.set(false); } }); }
}
