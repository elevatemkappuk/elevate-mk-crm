import { Component, input, output, viewChild } from '@angular/core';
import { Venue } from '../../core/venues/venue.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { VenueWritePageComponent } from './venue-write-page.component';

@Component({ selector: 'app-venue-write-drawer', standalone: true, imports: [CrmDrawerComponent, VenueWritePageComponent], templateUrl: './venue-write-drawer.component.html' })
export class VenueWriteDrawerComponent {
  readonly creationMode = input(false);
  readonly writer = viewChild(VenueWritePageComponent); readonly sheet = viewChild(CrmDrawerComponent); readonly closed = output<void>(); readonly saved = output<Venue>();
  requestClose(): void { this.sheet()?.requestClose(); }
}
