import { Component, input, output, viewChild } from '@angular/core';

import { EventRecord } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { EventWritePageComponent } from './event-write-page.component';

@Component({
  selector: 'app-event-write-drawer',
  standalone: true,
  imports: [CrmDrawerComponent, EventWritePageComponent],
  templateUrl: './event-write-drawer.component.html',
})
export class EventWriteDrawerComponent {
  readonly mode = input<'create' | 'edit' | 'reschedule'>('create');
  readonly event = input<EventRecord | null>(null);
  readonly writer = viewChild(EventWritePageComponent);
  readonly sheet = viewChild(CrmDrawerComponent);
  readonly closed = output<void>();
  readonly saved = output<EventRecord>();

  requestClose(): void { this.sheet()?.requestClose(); }
}
