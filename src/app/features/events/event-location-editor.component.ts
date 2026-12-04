import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, output, signal } from '@angular/core';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { LocationDetails, LocationSource } from '../../core/events/events.types';

export interface EventLocationEditorValue {
  location_source: LocationSource | null;
  venue: number | null;
  venue_space: number | null;
  location_name: string;
  location_details: LocationDetails | null;
  online_platform: string;
  online_join_url: string;
  online_access_instructions: string;
}

export interface EventLocationOption { id: number; name: string; town?: string; }

const emptyValue = (): EventLocationEditorValue => ({ location_source: null, venue: null, venue_space: null, location_name: '', location_details: null, online_platform: '', online_join_url: '', online_access_instructions: '' });

@Component({
  selector: 'app-event-location-editor',
  imports: [CommonModule],
  templateUrl: './event-location-editor.component.html',
  styleUrl: './event-location-editor.component.css',
})
export class EventLocationEditorComponent {
  readonly access = inject(StaffAccessService);
  readonly value = input<EventLocationEditorValue>(emptyValue());
  readonly venues = input<readonly EventLocationOption[]>([]);
  readonly spaces = input<readonly EventLocationOption[]>([]);
  readonly onlineAllowed = input(true);
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly success = input<string | null>(null);

  readonly valueChange = output<EventLocationEditorValue>();
  readonly validityChange = output<boolean>();
  readonly touched = output<void>();

  readonly source = signal<LocationSource | null>(null);
  readonly venueId = signal<number | null>(null);
  readonly spaceId = signal<number | null>(null);
  readonly locationName = signal('');
  readonly details = signal<LocationDetails>({});
  readonly onlinePlatform = signal('');
  readonly onlineJoinUrl = signal('');
  readonly onlineInstructions = signal('');
  readonly validationError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const value = this.value();
      this.source.set(value.location_source ?? null);
      this.venueId.set(value.venue ?? null);
      this.spaceId.set(value.venue_space ?? null);
      this.locationName.set(value.location_name || '');
      const details = { ...(value.location_details || {}) } as LocationDetails;
      if (!this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) delete details.restricted_arrival_instructions;
      this.details.set(details);
      this.onlinePlatform.set(value.online_platform || '');
      this.onlineJoinUrl.set(value.online_join_url || '');
      this.onlineInstructions.set(value.online_access_instructions || '');
      this.validationError.set(null);
    });
  }

  sourceLabel(source: LocationSource | null): string { return source === 'REUSABLE_VENUE' ? 'Reusable venue' : source === 'ONE_OFF_STRUCTURED' ? 'One-off structured' : source === 'LEGACY_UNSTRUCTURED' ? 'Legacy unstructured' : source === 'ONLINE' ? 'Online' : 'Automatic compatibility mode'; }
  isOnline(): boolean { return this.source() === 'ONLINE'; }
  isReusable(): boolean { return this.source() === 'REUSABLE_VENUE'; }
  isOneOff(): boolean { return this.source() === 'ONE_OFF_STRUCTURED' || this.source() === 'LEGACY_UNSTRUCTURED' || this.source() === null; }

  updateSource(value: string): void { const source = (value || null) as LocationSource | null; this.source.set(source); if (source === 'ONLINE') { this.venueId.set(null); this.spaceId.set(null); } this.emit(); }
  updateVenue(value: string): void { this.venueId.set(this.numberOrNull(value)); this.emit(); }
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

  emit(): void {
    if (this.disabled() || this.loading()) return;
    const details = { ...this.details() } as LocationDetails;
    if (!this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) delete details.restricted_arrival_instructions;
    const submittedDetails = Object.values(details).some(value => value !== '' && value !== null && value !== undefined) ? details : null;
    this.validationError.set(null);
    const next: EventLocationEditorValue = { location_source: this.source(), venue: this.isOnline() ? null : this.venueId(), venue_space: this.isOnline() ? null : this.spaceId(), location_name: this.locationName().trim(), location_details: submittedDetails, online_platform: this.isOnline() ? this.onlinePlatform().trim() : '', online_join_url: this.isOnline() ? this.onlineJoinUrl().trim() : '', online_access_instructions: this.isOnline() ? this.onlineInstructions().trim() : '' };
    this.valueChange.emit(next);
    this.validityChange.emit(this.isValid(next));
  }

  markTouched(): void { this.touched.emit(); this.emit(); }
  private isValid(value: EventLocationEditorValue): boolean { return !this.isOnline() || Boolean(value.online_join_url || value.online_access_instructions); }
  private numberOrNull(value: string): number | null { const parsed = Number(value); return Number.isInteger(parsed) && parsed > 0 ? parsed : null; }
}
