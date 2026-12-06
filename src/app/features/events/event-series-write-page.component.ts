import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventSeriesWriteRequest, EventTag, LocationSource } from '../../core/events/events.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventLocationEditorComponent, EventLocationOption, EventLocationEditorValue } from './event-location-editor.component';
import { locationWriteFields } from './event-location-contract';
import { EventClassificationEditorComponent } from './event-classification-editor.component';
import { VenueWriteDrawerComponent } from '../venues/venue-write-drawer.component';
import { Venue as VenueRecord } from '../../core/venues/venue.types';
import { formatSeriesDateTime, formatSeriesDuration, formatSeriesRecurrence, SeriesDateTimeDisplay } from './event-series-formatting';

@Component({
  selector: 'app-event-series-write-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent, CrmSectionCardComponent, EventLocationEditorComponent, EventClassificationEditorComponent, VenueWriteDrawerComponent],
  templateUrl: './event-series-write-page.component.html',
  styleUrl: './event-series-write-page.component.css',
})
export class EventSeriesWritePageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EventsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly venues = signal<EventLocationOption[]>([]);
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly addVenueOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    short_description: ['', Validators.maxLength(500)],
    description_html: [''],
    first_start_at: ['', Validators.required],
    default_duration_minutes: [60, [Validators.required, Validators.min(1), Validators.max(1440)]],
    timezone: ['Europe/London', Validators.required],
    frequency: ['WEEKLY' as 'WEEKLY' | 'MONTHLY' | 'ANNUALLY', Validators.required],
    interval: [1, [Validators.required, Validators.min(1), Validators.max(52)]],
    generation_mode: ['FINITE' as 'FINITE' | 'ROLLING', Validators.required],
    generation_until: [''],
    rolling_horizon_days: [180, [Validators.required, Validators.min(1), Validators.max(1095)]],
    format: ['IN_PERSON' as 'IN_PERSON' | 'ONLINE', Validators.required],
    location_source: ['REUSABLE_VENUE' as LocationSource | null],
    location_name: [''],
    venue: [null as number | null],
    venue_space: [null as number | null],
    location_details: [''],
    visibility: ['PUBLIC' as 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY', Validators.required],
    category: [null as number | null],
    tags: [[] as number[]],
    online_platform: [''],
    online_join_url: [''],
    online_access_instructions: [''],
  });

  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');
  readonly canOnlineAccess = () => this.access.hasCapability('EVENTS_ONLINE_ACCESS_READ');
  readonly canManageCategory = () => this.access.hasCapability('EVENTS_CATEGORY_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canManageTag = () => this.access.hasCapability('EVENTS_TAG_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canCreateVenue = () => this.access.hasCapability('EVENTS_VENUE_MANAGE');
  frequencyUnit(): string { return this.form.controls.frequency.value === 'MONTHLY' ? 'month' : this.form.controls.frequency.value === 'ANNUALLY' ? 'year' : 'week'; }
  firstOccurrenceDisplay(): SeriesDateTimeDisplay | null { return formatSeriesDateTime(this.form.controls.first_start_at.value, this.form.controls.timezone.value); }
  generationUntilDisplay(): SeriesDateTimeDisplay | null { return formatSeriesDateTime(this.form.controls.generation_until.value, this.form.controls.timezone.value); }
  recurrenceSummary(): string { return formatSeriesRecurrence(this.form.controls.interval.value, this.form.controls.frequency.value); }
  durationSummary(): string { return formatSeriesDuration(this.form.controls.default_duration_minutes.value); }
  generationSummary(): string { return this.form.controls.generation_mode.value === 'FINITE' ? (this.generationUntilDisplay() ? 'Finite schedule' : 'Choose an end date') : `${this.form.controls.rolling_horizon_days.value || 0} days ahead`; }
  locationEditorValue(): EventLocationEditorValue {
    const raw = this.form.getRawValue();
    let details = null;
    try { details = raw.location_details.trim() ? JSON.parse(raw.location_details) : null; } catch { details = null; }
    return { format: raw.format, location_source: raw.location_source, venue: raw.venue, venue_space: raw.venue_space, location_name: raw.location_name, location_details: details ?? {}, online_platform: raw.online_platform, online_join_url: raw.online_join_url, online_access_instructions: raw.online_access_instructions };
  }
  applyLocationEditor(value: EventLocationEditorValue): void { this.form.patchValue({ format: value.format, location_source: value.location_source, location_name: value.location_name, venue: value.venue, venue_space: value.venue_space, location_details: value.location_details ? JSON.stringify(value.location_details) : '', online_platform: value.online_platform, online_join_url: value.online_join_url, online_access_instructions: value.online_access_instructions }); this.form.markAsDirty(); }
  venueCreated(value: VenueRecord): void { this.addVenueOpen.set(false); this.venues.update(values => [...values.filter(item => item.id !== value.id), value]); this.form.patchValue({ venue: value.id, venue_space: null, format: 'IN_PERSON', location_source: 'REUSABLE_VENUE' }); }
  categoryCreated(category: EventCategory): void { this.categories.update(values => [...values.filter(value => value.id !== category.id), category].sort((a, b) => a.name.localeCompare(b.name))); this.form.controls.category.setValue(category.id); this.form.markAsDirty(); }
  tagCreated(tag: EventTag): void { this.tags.update(values => [...values.filter(value => value.id !== tag.id), tag].sort((a, b) => a.name.localeCompare(b.name))); this.form.controls.tags.setValue([...this.form.controls.tags.value, tag.id]); this.form.markAsDirty(); }
  setLocationSource(value: LocationSource | null): void { this.form.controls.location_source.setValue(value); }
  setLocationVenue(value: number | null): void { this.form.controls.venue.setValue(value); }
  setLocationSpace(value: number | null): void { this.form.controls.venue_space.setValue(value); }
  setLocationDetails(value: import('../../core/events/events.types').LocationDetails): void { this.form.controls.location_details.setValue(JSON.stringify(value, null, 2)); }

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.access.hasCapability('EVENTS_READ')) {
        if (this.categories().length) this.categories.set([]);
        if (this.tags().length) this.tags.set([]);
      }
      if (!this.canOnlineAccess()) { this.form.controls.online_platform.setValue(''); this.form.controls.online_join_url.setValue(''); this.form.controls.online_access_instructions.setValue(''); }
      if (!this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) { const raw = this.form.controls.location_details.value; if (raw.trim()) { try { const value = JSON.parse(raw); if (value && typeof value === 'object') { delete value.restricted_arrival_instructions; this.form.controls.location_details.setValue(JSON.stringify(value)); } } catch { this.form.controls.location_details.setValue(''); } } }
    });
    this.service.listVenues().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (this.access.hasCapability('EVENTS_READ')) this.venues.set(values); } });
    this.service.listCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (this.access.hasCapability('EVENTS_READ')) this.categories.set(values); } });
    this.service.listTags().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (this.access.hasCapability('EVENTS_READ')) this.tags.set(values); } });
  }

  submit(): void {
    const raw = this.form.getRawValue();
    if (!this.canManage() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    if (raw.generation_mode === 'FINITE' && !raw.generation_until) {
      this.form.controls.generation_until.markAsTouched();
      this.error.set('Finite series need a generation end date.');
      return;
    }
    if (raw.format === 'ONLINE' && this.canOnlineAccess() && !raw.online_join_url.trim() && !raw.online_access_instructions.trim()) {
      this.error.set('Online series need a join URL or access instructions.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const request: EventSeriesWriteRequest = {
      title: raw.title.trim(),
      short_description: raw.short_description.trim(),
      description_html: raw.description_html,
      category: raw.category,
      tags: raw.tags,
      venue: null,
      venue_space: null,
      format: raw.format,
      online_platform: '',
      online_join_url: '',
      online_access_instructions: '',
      visibility: raw.visibility,
      timezone: raw.timezone.trim(),
      first_start_at: this.toIso(raw.first_start_at),
      default_duration_minutes: raw.default_duration_minutes,
      recurrence_rule: JSON.stringify({ frequency: raw.frequency, interval: raw.interval }),
      generation_mode: raw.generation_mode,
      generation_until: raw.generation_mode === 'FINITE' ? this.toIso(raw.generation_until) : null,
      rolling_horizon_days: raw.rolling_horizon_days,
    };
    const location = locationWriteFields(this.locationEditorValue(), this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE'));
    request.format = location.format;
    request.location_source = location.location_source;
    if (location.location_details !== undefined) request.location_details = location.location_details;
    request.venue = location.venue;
    request.venue_space = location.venue_space;
    request.online_platform = this.canOnlineAccess() ? location.online_platform : '';
    request.online_join_url = this.canOnlineAccess() ? location.online_join_url : '';
    request.online_access_instructions = this.canOnlineAccess() ? location.online_access_instructions : '';
    this.service.createSeries(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: series => { this.saving.set(false); this.toast.success('Event Series created', 'Preview the schedule before applying occurrences.'); void this.router.navigate(['/event-series', series.id]); },
      error: () => { this.saving.set(false); this.error.set(null); this.toast.error('Event Series could not be saved', 'Check the recurrence boundary and your permissions, then try again.'); },
    });
  }

  private toIso(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }
}
