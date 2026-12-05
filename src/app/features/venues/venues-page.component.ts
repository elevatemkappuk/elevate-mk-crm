import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { FacilityDefinition, Venue, VenueDirectoryQuery, PaginatedVenues } from '../../core/venues/venue.types';
import { VenueService } from '../../core/venues/venue.service';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { VenueWriteDrawerComponent } from './venue-write-drawer.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';

@Component({
  selector: 'app-venues-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CrmDrawerComponent, StateMessageComponent, StatusBadgeComponent, VenueWriteDrawerComponent, CrmClickableRowDirective],
  templateUrl: './venues-page.component.html',
  styleUrl: './venues-page.component.css',
})
export class VenuesPageComponent {
  readonly access = inject(StaffAccessService);
  private readonly service = inject(VenueService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  readonly addOpen = signal(false);
  readonly advancedFiltersOpen = signal(false);
  readonly facilitySearch = signal('');
  readonly facilities = signal<FacilityDefinition[]>([]);
  private facilitiesRequested = false;
  readonly query = signal<VenueDirectoryQuery>({ q: '', lifecycle: 'ACTIVE,INACTIVE', facility: '', page: 1, page_size: 25 });
  readonly response = signal<PaginatedVenues | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private requestVersion = 0;
  private facilityRequestVersion = 0;
  private accessRecoveryPending = false;
  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canCreate = () => this.access.hasCapability('EVENTS_VENUE_MANAGE');
  readonly canFacilityFilter = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  readonly filteredFacilities = computed(() => {
    const search = this.facilitySearch().trim().toLowerCase();
    return this.facilities().filter(item => !search || `${item.name} ${item.category || ''}`.toLowerCase().includes(search));
  });

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      const allowed = ready && this.canFacilityFilter();
      if (!allowed) { this.facilityRequestVersion += 1; this.facilities.set([]); this.facilitiesRequested = false; }
      if (!ready || !this.canRead()) {
        this.accessRecoveryPending = true;
        this.requestVersion += 1;
        this.response.set(null); this.addOpen.set(false); this.advancedFiltersOpen.set(false); this.loading.set(false);
        this.error.set(ready ? 'You do not have permission to view venues.' : null);
        return;
      }
      if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => this.load());
      }
      if (!allowed) return;
      if (!this.facilitiesRequested) {
        this.facilitiesRequested = true;
        const version = ++this.facilityRequestVersion;
        this.service.facilityDefinitions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: values => { if (version === this.facilityRequestVersion && this.access.status() === 'ready' && this.canFacilityFilter()) this.facilities.set(values.filter(item => item.is_active)); },
          error: () => { if (version === this.facilityRequestVersion && this.access.status() === 'ready' && this.canFacilityFilter()) this.facilities.set([]); },
        });
      }
    });
    this.load();
  }

  load(): void {
    if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view venues.'); return; }
    const version = ++this.requestVersion;
    this.loading.set(true); this.error.set(null);
    this.service.list(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.response.set(value); this.loading.set(false); },
      error: () => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set('Venues could not be loaded right now.'); this.loading.set(false); },
    });
  }

  update(patch: Partial<VenueDirectoryQuery>): void { this.query.update(value => ({ ...value, ...patch, page: 1 })); this.load(); }
  pageCount(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  go(page: number): void { if (page < 1 || page > this.pageCount()) return; this.query.update(value => ({ ...value, page })); this.load(); }
  countLabel(): string { const count = this.response()?.count ?? 0; return `${count} venue${count === 1 ? '' : 's'}`; }
  activeFilterCount(): number { const current = this.query(); return [current.q, current.facility, current.lifecycle !== 'ACTIVE,INACTIVE' ? current.lifecycle : ''].filter(Boolean).length; }
  selectFacility(slug: string): void { this.update({ facility: slug }); }
  clearAdvancedFilters(): void { this.facilitySearch.set(''); this.update({ facility: '' }); this.advancedFiltersOpen.set(false); }
  statusLabel(state: Venue['lifecycle_state']): string { return state === 'ACTIVE' ? 'Active' : state === 'INACTIVE' ? 'Inactive' : 'Archived'; }
  statusTone(venue: Venue): StatusBadgeTone { return venue.lifecycle_state === 'ACTIVE' ? 'success' : venue.lifecycle_state === 'INACTIVE' ? 'warning' : 'neutral'; }
  countryName(code: string): string { return ({ GB: 'United Kingdom', IE: 'Ireland', US: 'United States', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', ZA: 'South Africa', MW: 'Malawi', DE: 'Germany', FR: 'France', ES: 'Spain', IT: 'Italy', NL: 'Netherlands', AE: 'United Arab Emirates' } as Record<string, string>)[code] || code; }
  venueCreated(): void { this.addOpen.set(false); this.toast.success('Venue created'); this.load(); }
}
