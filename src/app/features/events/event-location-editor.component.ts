import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap, of } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { LocationDetails, LocationSource } from '../../core/events/events.types';
import { VenueService } from '../../core/venues/venue.service';
import { CountrySelectorComponent } from '../../shared/ui/country-selector.component';

export interface EventLocationEditorValue {
  format: 'IN_PERSON' | 'ONLINE';
  location_source: LocationSource | null;
  venue: number | null;
  venue_space: number | null;
  location_name: string;
  location_details: LocationDetails | null;
  online_platform: string;
  online_join_url: string;
  online_access_instructions: string;
}

export interface EventLocationOption { id: number; name: string; town?: string; address_line_1?: string; postcode?: string; country_code?: string; lifecycle_state?: string; }

const emptyValue = (): EventLocationEditorValue => ({ format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: null, venue_space: null, location_name: '', location_details: null, online_platform: '', online_join_url: '', online_access_instructions: '' });

@Component({
  selector: 'app-event-location-editor',
  standalone: true,
  imports: [CommonModule, CountrySelectorComponent],
  templateUrl: './event-location-editor.component.html',
  styleUrl: './event-location-editor.component.css',
})
export class EventLocationEditorComponent {
  readonly access = inject(StaffAccessService);
  readonly value = input<EventLocationEditorValue>(emptyValue());
  readonly venues = input<readonly EventLocationOption[]>([]);
  readonly onlineAllowed = input(true);
  readonly canCreateVenue = input(false);
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly success = input<string | null>(null);

  readonly valueChange = output<EventLocationEditorValue>();
  readonly validityChange = output<boolean>();
  readonly touched = output<void>();
  readonly addVenueRequested = output<void>();

  readonly source = signal<LocationSource | null>(null);
  readonly venueId = signal<number | null>(null);
  readonly spaceId = signal<number | null>(null);
  readonly locationName = signal('');
  readonly details = signal<LocationDetails>({});
  readonly onlinePlatform = signal('');
  readonly onlineJoinUrl = signal('');
  readonly onlineInstructions = signal('');
  readonly validationError = signal<string | null>(null);
  readonly format = signal<'IN_PERSON' | 'ONLINE'>('IN_PERSON');
  readonly locationType = signal<'VENUE' | 'ONE_OFF'>('ONE_OFF');
  readonly loadedSpaces = signal<EventLocationOption[]>([]);
  private readonly service = inject(VenueService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => {
      const value = this.value();
      this.format.set(value.format || (value.location_source === 'ONLINE' ? 'ONLINE' : 'IN_PERSON'));
      this.source.set(value.location_source ?? null);
      const hasPersistedLocation = Boolean(value.location_source || value.venue || value.venue_space || value.location_name.trim() || Object.keys(value.location_details || {}).length);
      this.locationType.set(value.location_source === 'REUSABLE_VENUE' || (value.location_source === null && (value.venue !== null || !hasPersistedLocation)) ? 'VENUE' : 'ONE_OFF');
      this.venueId.set(this.numberOrNull(value.venue));
      this.spaceId.set(this.numberOrNull(value.venue_space));
      this.locationName.set(value.location_name || '');
      const details = { country_code: 'GB', ...(value.location_details || {}) } as LocationDetails;
      if (!this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) delete details.restricted_arrival_instructions;
      this.details.set(details);
      this.onlinePlatform.set(value.online_platform || '');
      this.onlineJoinUrl.set(value.online_join_url || '');
      this.onlineInstructions.set(value.online_access_instructions || '');
      this.validationError.set(null);
    });
    effect(() => {
      const venueId = this.venueId();
      if (!venueId || this.format() !== 'IN_PERSON' || this.locationType() !== 'VENUE') { this.loadedSpaces.set([]); return; }
      this.service.spaces(venueId).pipe(takeUntilDestroyed(this.destroyRef), switchMap(values => of(values.filter(item => item.lifecycle_state !== 'ARCHIVED').map(item => ({ id: item.id, name: item.name, town: item.floor || item.room_number || undefined, lifecycle_state: item.lifecycle_state })) ))).subscribe({ next: values => { if (this.venueId() === venueId) this.loadedSpaces.set(values); }, error: () => this.loadedSpaces.set([]) });
    });
  }

  isOnline(): boolean { return this.format() === 'ONLINE'; }
  isReusable(): boolean { return this.format() === 'IN_PERSON' && this.locationType() === 'VENUE'; }
  isOneOff(): boolean { return this.format() === 'IN_PERSON' && this.locationType() === 'ONE_OFF'; }

  updateSource(value: string): void { if (value === 'ONLINE') this.updateFormat('ONLINE'); else if (value === 'REUSABLE_VENUE') { this.updateFormat('IN_PERSON'); this.updateLocationType('VENUE'); } else { this.updateFormat('IN_PERSON'); this.updateLocationType('ONE_OFF'); } }
  updateFormat(value: 'IN_PERSON' | 'ONLINE'): void { this.format.set(value); if (value === 'ONLINE') { this.source.set('ONLINE'); this.venueId.set(null); this.spaceId.set(null); } else if (this.locationType() === 'VENUE') this.source.set('REUSABLE_VENUE'); else this.source.set('ONE_OFF_STRUCTURED'); this.emit(); }
  updateLocationType(value: 'VENUE' | 'ONE_OFF'): void { this.locationType.set(value); this.spaceId.set(null); this.source.set(value === 'VENUE' ? 'REUSABLE_VENUE' : 'ONE_OFF_STRUCTURED'); this.emit(); }
  updateVenue(value: string): void { this.venueId.set(this.numberOrNull(value)); this.spaceId.set(null); this.source.set('REUSABLE_VENUE'); this.emit(); }
  updateSpace(value: string): void { this.spaceId.set(this.numberOrNull(value)); this.emit(); }
  updateLocationName(value: string): void { this.locationName.set(value); this.emit(); }
  updateDetail(key: keyof LocationDetails, value: string): void {
    const next = { ...this.details() } as LocationDetails;
    if (key === 'latitude' || key === 'longitude') next[key] = value.trim() ? Number(value) : null;
    else next[key] = value;
    this.details.set(next);
    this.emit();
  }
  updateOnlinePlatform(value: string): void { this.onlinePlatform.set(value); this.emit(); }
  updateOnlineUrl(value: string): void { this.onlineJoinUrl.set(value); this.emit(); }
  updateOnlineInstructions(value: string): void { this.onlineInstructions.set(value); this.emit(); }
  selectedVenueSummary(): string { const venue = this.venues().find(item => this.sameId(item.id, this.venueId())); if (!venue) return this.venueId() ? 'The saved venue is not available in the current catalogue.' : 'Select a venue to inherit its address.'; return [venue.address_line_1, venue.town, venue.postcode, venue.country_code].filter(Boolean).join(', ') || 'Address details are unavailable.'; }
  hasSelectedVenueOption(): boolean { return this.venues().some(item => this.sameId(item.id, this.venueId())); }

  emit(): void {
    if (this.disabled() || this.loading()) return;
    const details = { ...this.details() } as LocationDetails;
    if (!this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) delete details.restricted_arrival_instructions;
    const submittedDetails = Object.values(details).some(value => value !== '' && value !== null && value !== undefined) ? details : {};
    this.validationError.set(null);
    const next: EventLocationEditorValue = { format: this.format(), location_source: this.isOnline() ? 'ONLINE' : this.isReusable() ? 'REUSABLE_VENUE' : 'ONE_OFF_STRUCTURED', venue: this.isReusable() ? this.venueId() : null, venue_space: this.isReusable() ? this.spaceId() : null, location_name: this.isOnline() ? '' : this.locationName().trim(), location_details: this.isOneOff() ? submittedDetails : {}, online_platform: this.isOnline() ? this.onlinePlatform().trim() : '', online_join_url: this.isOnline() ? this.onlineJoinUrl().trim() : '', online_access_instructions: this.isOnline() ? this.onlineInstructions().trim() : '' };
    this.valueChange.emit(next);
    this.validityChange.emit(this.isValid(next));
  }

  markTouched(): void { this.touched.emit(); this.emit(); }
  private isValid(value: EventLocationEditorValue): boolean { return !this.isOnline() || Boolean(value.online_join_url || value.online_access_instructions); }
  private sameId(left: number | string | null | undefined, right: number | string | null | undefined): boolean { return left != null && right != null && String(left) === String(right); }
  private numberOrNull(value: string | number | null | undefined): number | null { if (value === null || value === undefined || value === '') return null; const parsed = Number(value); return Number.isInteger(parsed) && parsed > 0 ? parsed : null; }
}
