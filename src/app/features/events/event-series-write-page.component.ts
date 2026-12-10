import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventSeries, EventSeriesWriteRequest, EventTag, LocationSource, PrecreationRecurrencePreview } from '../../core/events/events.types';
import { CrmDatePickerComponent } from '../../shared/ui/crm-date-picker.component';
import { CrmSelectComponent, CrmSelectOption } from '../../shared/ui/crm-select.component';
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
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent, CrmSectionCardComponent, CrmDatePickerComponent, CrmSelectComponent, EventLocationEditorComponent, EventClassificationEditorComponent, VenueWriteDrawerComponent],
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
  readonly drawer = input(false);
  readonly saved = output<EventSeries>();
  readonly cancelled = output<void>();
  readonly step = signal<1 | 2>(1);
  readonly previewReady = signal(false);
  readonly preview = signal<PrecreationRecurrencePreview | null>(null);
  readonly previewLoading = signal(false);
  readonly previewError = signal<string | null>(null);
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
    first_start_date: ['', Validators.required],
    first_start_time: ['', Validators.required],
    default_duration_minutes: [60, [Validators.required, Validators.min(1), Validators.max(1440)]],
    timezone: ['Europe/London', Validators.required],
    frequency: ['WEEKLY' as 'WEEKLY' | 'MONTHLY' | 'ANNUALLY', Validators.required],
    interval: [1, [Validators.required, Validators.min(1), Validators.max(52)]],
    generation_mode: ['FINITE' as 'FINITE' | 'ROLLING', Validators.required],
    generation_until_date: [''],
    generation_until_time: ['23:59'],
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
  readonly frequencyOptions: readonly CrmSelectOption[] = [{ value: 'WEEKLY', label: 'week' }, { value: 'MONTHLY', label: 'month' }, { value: 'ANNUALLY', label: 'year' }];
  readonly timezoneOptions = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/London', 'Europe/Dublin', 'Europe/Paris', 'America/New_York', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Kolkata', 'Australia/Sydney'];
  frequencyValue(): string { return this.form.controls.frequency.value || 'WEEKLY'; }
  frequencyUnit(): string { const unit = this.form.controls.frequency.value === 'MONTHLY' ? 'month' : this.form.controls.frequency.value === 'ANNUALLY' ? 'year' : 'week'; return this.form.controls.interval.value === 1 ? unit : `${unit}s`; }
  firstStartValue(): string { return this.combineDateTime(this.form.controls.first_start_date.value, this.form.controls.first_start_time.value); }
  generationUntilValue(): string { return this.combineDateTime(this.form.controls.generation_until_date.value, this.form.controls.generation_until_time.value); }
  firstOccurrenceDisplay(): SeriesDateTimeDisplay | null { return formatSeriesDateTime(this.firstStartValue(), this.form.controls.timezone.value); }
  generationUntilDisplay(): SeriesDateTimeDisplay | null { return formatSeriesDateTime(this.generationUntilValue(), this.form.controls.timezone.value); }
  recurrenceSummary(): string { return formatSeriesRecurrence(this.form.controls.interval.value, this.form.controls.frequency.value); }
  durationSummary(): string { return formatSeriesDuration(this.form.controls.default_duration_minutes.value); }
  generationSummary(): string { return this.form.controls.generation_mode.value === 'FINITE' ? (this.generationUntilDisplay() ? 'Finite schedule' : 'Choose an end date') : `${this.form.controls.rolling_horizon_days.value || 0} days ahead`; }
  scheduleSummarySentence(): string {
    const repeat = `Repeats every ${this.frequencyUnit()}`;
    if (this.form.controls.generation_mode.value === 'FINITE' && this.form.controls.generation_until_date.value) {
      const [year, month, day] = this.form.controls.generation_until_date.value.split('-').map(Number);
      const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
      return `${repeat} until ${date}.`;
    }
    return `${repeat} with an ongoing ${this.form.controls.rolling_horizon_days.value || 0}-day window.`;
  }
  setFrequency(value: string): void { this.form.controls.frequency.setValue(value as 'WEEKLY' | 'MONTHLY' | 'ANNUALLY'); this.invalidatePreview(); }
  setTimezone(value: string): void { this.form.controls.timezone.setValue(value); this.invalidatePreview(); }
  setGenerationMode(value: 'FINITE' | 'ROLLING'): void { this.form.controls.generation_mode.setValue(value); this.invalidatePreview(); }
  previewSchedule(): void {
    this.previewError.set(null);
    if (this.previewLoading()) return;
    this.form.markAllAsTouched();
    const raw = this.form.getRawValue();
    if (!this.canManage() || this.form.invalid || (raw.generation_mode === 'FINITE' && !this.generationUntilValue())) {
      if (raw.generation_mode === 'FINITE' && !this.generationUntilValue()) this.previewError.set('Choose an end date before previewing the schedule.');
      return;
    }
    if (raw.generation_mode === 'FINITE' && this.generationUntilValue() < this.firstStartValue()) {
      this.previewError.set('The generation end must not be before the first occurrence.');
      return;
    }
    this.previewLoading.set(true);
    this.preview.set(null);
    this.service.precreationRecurrencePreview({
      timezone: raw.timezone.trim(), first_start_at: this.toIso(this.firstStartValue(), raw.timezone),
      default_duration_minutes: raw.default_duration_minutes, frequency: raw.frequency, interval: raw.interval,
      generation_mode: raw.generation_mode, generation_until: raw.generation_mode === 'FINITE' ? this.toIso(this.generationUntilValue(), raw.timezone) : null,
      rolling_horizon_days: raw.rolling_horizon_days,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.previewLoading.set(false); this.preview.set(value); this.previewReady.set(true); this.step.set(2); },
      error: () => { this.previewLoading.set(false); this.previewReady.set(false); this.previewError.set('The schedule preview could not be loaded. Check the recurrence settings and try again.'); },
    });
  }
  backToSchedule(): void { if (!this.saving()) this.step.set(1); }
  invalidatePreview(): void { this.previewReady.set(false); this.preview.set(null); if (this.step() === 2) this.step.set(1); }
  occurrenceDisplay(value: string): SeriesDateTimeDisplay | null { return formatSeriesDateTime(value, this.preview()?.timezone || this.form.controls.timezone.value); }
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
    if (this.drawer() && (this.step() !== 2 || !this.previewReady())) return;
    const raw = this.form.getRawValue();
    if (!this.canManage() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    if (raw.generation_mode === 'FINITE' && !this.generationUntilValue()) {
      this.form.controls.generation_until_date.markAsTouched();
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
      format: this.drawer() ? 'IN_PERSON' : raw.format,
      online_platform: '',
      online_join_url: '',
      online_access_instructions: '',
      visibility: raw.visibility,
      timezone: raw.timezone.trim(),
      first_start_at: this.toIso(this.firstStartValue(), raw.timezone),
      default_duration_minutes: raw.default_duration_minutes,
      recurrence_rule: JSON.stringify({ frequency: raw.frequency, interval: raw.interval }),
      generation_mode: raw.generation_mode,
      generation_until: raw.generation_mode === 'FINITE' ? this.toIso(this.generationUntilValue(), raw.timezone) : null,
      rolling_horizon_days: raw.rolling_horizon_days,
    };
    if (!this.drawer()) {
      const location = locationWriteFields(this.locationEditorValue(), this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE'));
      request.format = location.format;
      request.location_source = location.location_source;
      if (location.location_details !== undefined) request.location_details = location.location_details;
      request.venue = location.venue;
      request.venue_space = location.venue_space;
      request.online_platform = this.canOnlineAccess() ? location.online_platform : '';
      request.online_join_url = this.canOnlineAccess() ? location.online_join_url : '';
      request.online_access_instructions = this.canOnlineAccess() ? location.online_access_instructions : '';
    }
    this.service.createSeries(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: series => { this.saving.set(false); this.form.markAsPristine(); this.toast.success('Event Series created', 'The Event Series was created.'); if (this.drawer()) this.saved.emit(series); else void this.router.navigate(['/event-series', series.id]); },
      error: () => { this.saving.set(false); this.error.set('Event Series could not be created. Your entered details and confirmed preview are still available.'); this.toast.error('Event Series could not be created', 'Review the highlighted details and try again.'); },
    });
  }

  hasUnsavedChanges(): boolean { return this.form.dirty; }
  cancel(): void { if (!this.saving()) this.cancelled.emit(); }

  private toIso(value: string, timezone: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match || !timezone) return value;
    const wallTime = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
    let candidate = wallTime;
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map(part => [part.type, part.value]));
      const represented = Date.UTC(Number(parts['year']), Number(parts['month']) - 1, Number(parts['day']), Number(parts['hour']), Number(parts['minute']), Number(parts['second']));
      const next = wallTime - (represented - candidate);
      if (next === candidate) return new Date(next).toISOString();
      candidate = next;
    }
    return new Date(candidate).toISOString();
  }

  private combineDateTime(date: string, time: string): string { return date && time ? `${date}T${time}` : ''; }
}
