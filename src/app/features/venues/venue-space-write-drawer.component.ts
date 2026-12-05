import { Component, input, output, viewChild } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { VenueSpaceWritePageComponent } from './venue-space-write-page.component';

@Component({ selector: 'app-venue-space-write-drawer', standalone: true, imports: [CrmDrawerComponent, VenueSpaceWritePageComponent], templateUrl: './venue-space-write-drawer.component.html' })
export class VenueSpaceWriteDrawerComponent {
  readonly venueId = input.required<number>(); readonly spaceId = input<number | null>(null); readonly writer = viewChild(VenueSpaceWritePageComponent); readonly sheet = viewChild(CrmDrawerComponent); readonly closed = output<void>(); readonly saved = output<void>();
  requestClose(): void { this.sheet()?.requestClose(); }
}
