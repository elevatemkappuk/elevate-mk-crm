import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { VenueDirectoryQuery, Venue, PaginatedVenues } from '../../core/venues/venue.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { VenueWriteDrawerComponent } from './venue-write-drawer.component';

@Component({ selector: 'app-venues-page', imports: [CommonModule, FormsModule, RouterLink, StateMessageComponent, StatusBadgeComponent, VenueWriteDrawerComponent], templateUrl: './venues-page.component.html', styleUrl: './venues-page.component.css' })
export class VenuesPageComponent {
  readonly access = inject(StaffAccessService); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef); private readonly toast = inject(ToastService); readonly addOpen = signal(false);
  readonly query = signal<VenueDirectoryQuery>({ q: '', lifecycle: 'ACTIVE,INACTIVE', facility: '', page: 1, page_size: 25 }); readonly response = signal<PaginatedVenues | null>(null); readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly canRead = () => this.access.hasCapability('EVENTS_READ'); readonly canCreate = () => this.access.hasCapability('EVENTS_VENUE_MANAGE'); readonly canFacilityFilter = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  constructor() { this.load(); }
  load(): void { if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view venues.'); return; } this.loading.set(true); this.service.list(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.response.set(value); this.loading.set(false); }, error: () => { this.error.set('Venues could not be loaded right now.'); this.loading.set(false); } }); }
  update(patch: Partial<VenueDirectoryQuery>): void { this.query.update(value => ({ ...value, ...patch, page: 1 })); this.load(); }
  pageCount(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  go(page: number): void { if (page < 1 || page > this.pageCount()) return; this.query.update(value => ({ ...value, page })); this.load(); }
  statusTone(v: Venue): 'success' | 'warning' | 'neutral' { return v.lifecycle_state === 'ACTIVE' ? 'success' : v.lifecycle_state === 'INACTIVE' ? 'warning' : 'neutral'; }
  venueCreated(): void { this.addOpen.set(false); this.toast.success('Venue created'); this.load(); }
}
