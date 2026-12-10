import { Component, output, viewChild } from '@angular/core';

import { EventSeries } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { EventSeriesWritePageComponent } from './event-series-write-page.component';

@Component({
  selector: 'app-event-series-write-drawer',
  standalone: true,
  imports: [CrmDrawerComponent, EventSeriesWritePageComponent],
  templateUrl: './event-series-write-drawer.component.html',
})
export class EventSeriesWriteDrawerComponent {
  readonly writer = viewChild(EventSeriesWritePageComponent);
  readonly sheet = viewChild(CrmDrawerComponent);
  readonly closed = output<void>();
  readonly saved = output<EventSeries>();

  requestClose(): void { this.sheet()?.requestClose(); }
}
