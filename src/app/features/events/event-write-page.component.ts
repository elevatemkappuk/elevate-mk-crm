import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, HostListener, inject, input, OnDestroy, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { EventsService } from '../../core/events/events.service';
import { AgendaReschedulePreview, EventCategory, EventMedia, EventRecord, EventTag, EventWriteRequest, LocationSource } from '../../core/events/events.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { MediaFilePickerComponent } from '../../shared/ui/media-file-picker.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventLocationEditorComponent, EventLocationOption, EventLocationEditorValue } from './event-location-editor.component';
import { locationEditorValueFromRecord, locationWriteFields } from './event-location-contract';
import { EventClassificationEditorComponent } from './event-classification-editor.component';
import { eventScheduleRangeValidator } from '../../core/events/event-scheduling.validators';
import { VenueWriteDrawerComponent } from '../venues/venue-write-drawer.component';
import { Venue as VenueRecord } from '../../core/venues/venue.types';
import { eventReturnQueryParams, EventReturnContext, readEventReturnContext } from './event-navigation-context';

@Component({
  selector: 'app-event-write-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent, ConfirmationDialogComponent, CrmSectionCardComponent, MediaFilePickerComponent, MediaPreviewDialogComponent, StatusBadgeComponent, EventLocationEditorComponent, EventClassificationEditorComponent, VenueWriteDrawerComponent],
  templateUrl: './event-write-page.component.html',
  styleUrl: './event-write-page.component.css',
})
export class EventWritePageComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService);
  readonly drawer = input(false);
  readonly mode = input<'create' | 'edit' | 'reschedule'>('create');
  readonly rescheduleEvent = input<EventRecord | null>(null);
  readonly agendaPreview = signal<AgendaReschedulePreview | null>(null);
  readonly agendaLoading = signal(false);
  readonly cancelled = output<void>();
  readonly saved = output<EventRecord>();
  private readonly destroyRef = inject(DestroyRef);
  readonly eventId = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly returnContext: EventReturnContext | null = readEventReturnContext(this.route.snapshot.queryParamMap);
  readonly event = signal<EventRecord | null>(null);
  readonly loading = signal(!!this.eventId);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly venues = signal<EventLocationOption[]>([]);
  readonly addVenueOpen = signal(false);
  readonly createCoverFile = signal<File | null>(null);
  readonly createCoverPreviewUrl = signal<string | null>(null);
  readonly persistedCover = signal<EventMedia | null>(null);
  readonly coverLoading = signal(false);
  readonly coverError = signal<string | null>(null);
  readonly coverLoadFailed = signal(false);
  readonly previewCover = signal<EventMedia | null>(null);
  readonly discardOpen = signal(false);
  private readonly originalCategoryId = signal<number | null | undefined>(undefined);
  private readonly originalTagIds = signal<number[] | undefined>(undefined);
  private readonly originalLocation = signal<EventLocationEditorValue | undefined>(undefined);
  private readonly pendingNavigation = signal<'events' | 'media' | null>(null);
  private requestVersion = 0;
  private catalogueRequestVersion = 0;
  private accessRecoveryPending = false;
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    short_description: ['', Validators.maxLength(500)],
    description_html: [''],
    start_at: ['', Validators.required],
    end_at: [''],
    timezone: ['Europe/London', Validators.required],
    location_name: [''],
    location_source: ['REUSABLE_VENUE' as LocationSource | null],
    location_details: [''],
    venue_space: [null as number | null],
    format: ['IN_PERSON' as 'IN_PERSON' | 'ONLINE', Validators.required],
    online_platform: [''],
    online_join_url: [''],
    online_access_instructions: [''],
    visibility: ['PUBLIC' as 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY', Validators.required],
    public_promotion_enabled: [false],
    promotional_summary: ['', Validators.maxLength(500)],
    promotional_cover_media: [null as number | null],
    venue: [null as number | null],
    category: [null as number | null],
    tags: [[] as number[]],
    reason: [''],
    move_agenda: [false],
  }, { validators: eventScheduleRangeValidator });

  readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');
  readonly canEdit = () => this.access.hasCapability('EVENTS_EDIT');
  readonly canOnlineAccess = () => this.access.hasCapability('EVENTS_ONLINE_ACCESS_READ');
  readonly canManageCategory = () => this.access.hasCapability('EVENTS_CATEGORY_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canManageTag = () => this.access.hasCapability('EVENTS_TAG_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canCreateVenue = () => this.access.hasCapability('EVENTS_VENUE_MANAGE');
  readonly canWrite = () => this.mode() === 'reschedule' ? this.canEdit() && this.access.hasCapability('EVENTS_CANCEL') : this.eventId ? this.canEdit() : this.canCreate();
  readonly canManageConsumerContent = () => this.access.hasCapability('EVENTS_CONSUMER_CONTENT_MANAGE');
  backLink(): string[] { return this.returnContext ? ['/event-series', String(this.returnContext.seriesId)] : ['/events']; }
  backQueryParams(): Record<string, unknown> { return this.returnContext ? { tab: 'recurrence' } : {}; }
  backLabel(): string { return this.returnContext ? 'Back to occurrences' : 'Back to events'; }
  returnQueryParams(tab?: string): Record<string, unknown> { return { ...eventReturnQueryParams(this.returnContext), ...(tab ? { tab } : {}) }; }
  private rescheduleInitializedId: number | null = null;
  locationEditorValue(): EventLocationEditorValue {
    const raw = this.form.getRawValue();
    let details = null;
    try { details = raw.location_details.trim() ? JSON.parse(raw.location_details) : null; } catch { details = null; }
    return { format: raw.format, location_source: raw.location_source, venue: raw.venue, venue_space: raw.venue_space, location_name: raw.location_name, location_details: details ?? {}, online_platform: raw.online_platform, online_join_url: raw.online_join_url, online_access_instructions: raw.online_access_instructions };
  }
  applyLocationEditor(value: EventLocationEditorValue): void {
    this.form.patchValue({ format: value.format, location_source: value.location_source, venue: value.venue, venue_space: value.venue_space, location_name: value.location_name, location_details: value.location_details ? JSON.stringify(value.location_details) : '', online_platform: value.online_platform, online_join_url: value.online_join_url, online_access_instructions: value.online_access_instructions });
    this.form.markAsDirty();
  }
  venueCreated(value: VenueRecord): void { this.addVenueOpen.set(false); this.venues.update(values => [...values.filter(item => item.id !== value.id), value]); this.form.patchValue({ venue: value.id, venue_space: null, format: 'IN_PERSON', location_source: 'REUSABLE_VENUE' }); }
  setLocationSource(value: import('../../core/events/events.types').LocationSource | null): void { this.form.controls.location_source.setValue(value); }
  setLocationVenue(value: number | null): void { this.form.controls.venue.setValue(value); }
  setLocationSpace(value: number | null): void { this.form.controls.venue_space.setValue(value); }
  setLocationDetails(value: import('../../core/events/events.types').LocationDetails): void { this.form.controls.location_details.setValue(JSON.stringify(value, null, 2)); }
  private clearRestrictedLocationDetails(): void { const raw = this.form.controls.location_details.value; if (!raw.trim()) return; try { const value = JSON.parse(raw); if (value && typeof value === 'object') { delete value.restricted_arrival_instructions; this.form.controls.location_details.setValue(JSON.stringify(value)); } } catch { this.form.controls.location_details.setValue(''); } }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (Object.keys(this.fieldErrors()).length) this.fieldErrors.set({});
      if (this.error()) this.error.set(null);
      if (this.mode() === 'reschedule' && this.agendaPreview()) this.agendaPreview.set(null);
    });
    effect(() => {
      const event = this.rescheduleEvent();
      if (this.mode() === 'reschedule' && event && this.rescheduleInitializedId !== event.id) {
        this.rescheduleInitializedId = event.id;
        untracked(() => this.initializeReschedule(event));
      }
    });
    effect(() => {
      const status = this.access.status();
      const accessReady = status === 'ready';
      const canReadMedia = accessReady && this.access.hasCapability('EVENTS_READ');
      const canManageMedia = accessReady && this.access.hasCapability('EVENTS_MEDIA_MANAGE');
      const authenticationLost = status === 'unauthenticated' || status === 'forbidden';
      const mediaReadLost = authenticationLost || (accessReady && !canReadMedia);
      const writeAccessLost = !accessReady || !canReadMedia || !this.canWrite();
      if (mediaReadLost) {
        if (this.persistedCover() !== null) this.persistedCover.set(null);
        if (this.previewCover() !== null) this.previewCover.set(null);
      }
      if (writeAccessLost) {
        this.accessRecoveryPending = true;
        this.requestVersion += 1;
        if (this.eventId) {
          this.event.set(null);
          this.originalLocation.set(undefined);
          this.loading.set(false);
          this.form.reset({ name: '', short_description: '', description_html: '', start_at: '', end_at: '', timezone: 'Europe/London', location_name: '', location_source: 'REUSABLE_VENUE', location_details: '', venue_space: null, format: 'IN_PERSON', online_platform: '', online_join_url: '', online_access_instructions: '', visibility: 'PUBLIC', public_promotion_enabled: false, promotional_summary: '', promotional_cover_media: null, venue: null, category: null, tags: [] });
        }
      } else if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => { this.loadCatalogues(); this.loadExistingEvent(); });
      }
      if (!accessReady || (accessReady && !this.access.hasCapability('EVENTS_READ'))) {
        this.catalogueRequestVersion += 1;
        if (this.categories().length) this.categories.set([]);
        if (this.tags().length) this.tags.set([]);
      }
      if (authenticationLost || (accessReady && !canManageMedia)) this.clearPendingCover();
      if (accessReady && !this.canOnlineAccess()) { this.form.controls.online_platform.setValue(''); this.form.controls.online_join_url.setValue(''); this.form.controls.online_access_instructions.setValue(''); }
      if (accessReady && !this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')) this.clearRestrictedLocationDetails();
    });
    this.loadCatalogues();
    if (this.eventId && this.mode() !== 'reschedule') this.loadExistingEvent();
  }

  private initializeReschedule(event: EventRecord): void {
    this.event.set(event);
    this.loading.set(false);
    this.form.reset({ name: event.name, short_description: '', description_html: '', start_at: this.toLocalInput(event.start_at), end_at: event.end_at ? this.toLocalInput(event.end_at) : '', timezone: event.timezone, location_name: '', location_source: null, location_details: '', venue_space: null, format: event.format, online_platform: '', online_join_url: '', online_access_instructions: '', visibility: event.visibility, public_promotion_enabled: false, promotional_summary: '', promotional_cover_media: null, venue: event.venue, category: null, tags: [], reason: '' });
    this.form.markAsPristine();
    this.eventsAgenda(event.id);
  }
  private eventsAgenda(id: number): void { this.service.getAgenda(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: agenda => { if (agenda.items.length) this.agendaPreview.set(null); } }); }
  previewAgendaMovement(): void { const raw = this.form.getRawValue(); const id = this.rescheduleEvent()?.id ?? this.eventId; const startAt = raw.start_at ? this.toIso(raw.start_at) : null; const endAt = raw.end_at ? this.toIso(raw.end_at) : null; if (!id || !startAt || !endAt) { this.error.set('Enter a valid replacement schedule before previewing agenda movement.'); return; } this.agendaLoading.set(true); this.service.previewAgendaReschedule(id, { start_at: startAt, end_at: endAt, timezone: raw.timezone.trim() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: preview => { this.agendaPreview.set(preview); this.agendaLoading.set(false); }, error: error => { this.agendaLoading.set(false); this.toast.error('Agenda preview unavailable', parseApiValidationError(error).summary ?? undefined); } }); }

  private loadExistingEvent(): void {
    if (!this.eventId || this.access.status() !== 'ready' || !this.canWrite()) return;
    const requestVersion = ++this.requestVersion;
    this.service.get(this.eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => {
        if (requestVersion !== this.requestVersion || this.access.status() !== 'ready' || !this.canWrite()) return;
        this.event.set(event);
        this.originalCategoryId.set(event.category ?? null);
        this.originalTagIds.set([...(event.tags ?? [])]);
        const location = locationEditorValueFromRecord(event, this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ'));
        this.originalLocation.set(location);
        this.form.patchValue({
            name: event.name,
            short_description: event.short_description,
            description_html: event.description_html,
            start_at: this.toLocalInput(event.start_at),
            end_at: event.end_at ? this.toLocalInput(event.end_at) : '',
            timezone: event.timezone,
          location_name: location.location_name,
          location_source: location.location_source,
          location_details: location.location_details ? JSON.stringify(location.location_details, null, 2) : '',
          venue_space: location.venue_space,
          format: location.format,
          online_platform: location.online_platform,
          online_join_url: location.online_join_url,
          online_access_instructions: location.online_access_instructions,
          venue: location.venue,
            visibility: event.visibility,
          public_promotion_enabled: event.public_promotion_enabled ?? false,
          promotional_summary: event.promotional_summary ?? '',
          promotional_cover_media: event.promotional_cover_media ?? null,
            category: event.category,
            tags: event.tags ?? [],
        });
        this.mergePersistedVenueOption(event);
        this.loadPersistedClassification(event, requestVersion);
        this.loadPersistedCover(event.id, requestVersion);
        this.loading.set(false);
      },
      error: () => { if (requestVersion !== this.requestVersion || this.access.status() !== 'ready' || !this.canWrite()) return; this.error.set('The event could not be loaded.'); this.loading.set(false); },
    });
  }

  private loadCatalogues(): void {
    const version = ++this.catalogueRequestVersion;
    this.service.listCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (version === this.catalogueRequestVersion && this.access.status() === 'ready' && this.access.hasCapability('EVENTS_READ')) this.categories.set(values); } });
    this.service.listTags().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (version === this.catalogueRequestVersion && this.access.status() === 'ready' && this.access.hasCapability('EVENTS_READ')) this.tags.set(values); } });
    this.service.listVenues().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (version !== this.catalogueRequestVersion || this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) return; this.venues.update(current => {
      const returnedIds = new Set(values.map(value => String(value.id)));
      return [...values, ...current.filter(value => !returnedIds.has(String(value.id)))];
    }); } });
  }

  private loadPersistedClassification(event: EventRecord, requestVersion: number): void {
    const category$ = event.category ? this.service.getCategory(event.category).pipe(catchError(() => of(null))) : of(null);
    const tags$ = forkJoin((event.tags ?? []).map(id => this.service.getTag(id).pipe(catchError(() => of(null)))));
    forkJoin({ category: category$, tags: tags$ }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ category, tags }) => {
      if (requestVersion !== this.requestVersion || this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) return;
      if (category) this.categories.update(values => [...values.filter(value => value.id !== category.id), category].sort((a, b) => a.name.localeCompare(b.name)));
      const resolvedTags = tags.filter((value): value is EventTag => value !== null);
      if (resolvedTags.length) this.tags.update(values => [...values.filter(value => !resolvedTags.some(tag => tag.id === value.id)), ...resolvedTags].sort((a, b) => a.name.localeCompare(b.name)));
    });
  }

  categoryCreated(category: EventCategory): void {
    this.categories.update(values => [...values.filter(value => value.id !== category.id), category].sort((a, b) => a.name.localeCompare(b.name)));
    this.form.controls.category.setValue(category.id);
    this.form.markAsDirty();
  }

  tagCreated(tag: EventTag): void {
    this.tags.update(values => [...values.filter(value => value.id !== tag.id), tag].sort((a, b) => a.name.localeCompare(b.name)));
    this.form.controls.tags.setValue([...this.form.controls.tags.value, tag.id]);
    this.form.markAsDirty();
  }

  private mergePersistedVenueOption(event: EventRecord): void {
    const venueId = locationEditorValueFromRecord(event, this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')).venue;
    if (!venueId) return;
    const snapshot = event.venue_snapshot ?? {};
    const rawSnapshotVenue = snapshot['venue'];
    const snapshotVenue = rawSnapshotVenue && typeof rawSnapshotVenue === 'object' ? rawSnapshotVenue as Record<string, unknown> : {};
    const option: EventLocationOption = {
      id: venueId,
      name: typeof snapshotVenue['name'] === 'string' ? snapshotVenue['name'] : `Saved venue (${venueId})`,
      address_line_1: typeof snapshot['address_line_1'] === 'string' ? snapshot['address_line_1'] : undefined,
      town: typeof snapshot['town'] === 'string' ? snapshot['town'] : undefined,
      postcode: typeof snapshot['postcode'] === 'string' ? snapshot['postcode'] : undefined,
      country_code: typeof snapshot['country_code'] === 'string' ? snapshot['country_code'] : undefined,
      lifecycle_state: typeof snapshotVenue['lifecycle_state'] === 'string' ? snapshotVenue['lifecycle_state'] : undefined,
    };
    this.venues.update(values => values.some(value => String(value.id) === String(venueId)) ? values : [option, ...values]);
  }

  @HostListener('window:beforeunload', ['$event'])
  protectUnload(event: BeforeUnloadEvent): void { if (this.hasUnsavedChanges() && !this.saving()) { event.preventDefault(); event.returnValue = ''; } }

  hasUnsavedChanges(): boolean { return this.form.dirty || this.createCoverFile() !== null; }
  cancel(): void { if (this.drawer()) { this.cancelled.emit(); return; } this.requestNavigation('events'); }
  requestMediaNavigation(): void { if (this.eventId && this.canReadMedia()) this.requestNavigation('media'); }
  continueEditing(): void { this.discardOpen.set(false); this.pendingNavigation.set(null); }
  confirmDiscard(): void {
    this.discardOpen.set(false);
    this.clearPendingCover();
    const destination = this.pendingNavigation();
    this.pendingNavigation.set(null);
    if (destination === 'media' && this.eventId) void this.router.navigate(['/events', this.eventId], { queryParams: this.returnQueryParams('media') });
    else if (this.returnContext) void this.router.navigate(this.backLink(), { queryParams: this.backQueryParams() });
    else void this.router.navigateByUrl('/events');
  }
  canReadMedia(): boolean { return this.access.hasCapability('EVENTS_READ'); }
  canManageCover(): boolean { return this.access.hasCapability('EVENTS_MEDIA_MANAGE') && !this.event()?.is_archived; }
  setCoverFile(file: File | null): void {
    if (this.eventId || !this.canManageCover() || this.saving()) return;
    this.releaseCoverPreview();
    this.createCoverFile.set(null);
    this.coverError.set(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      this.coverError.set('Choose a JPEG, PNG or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.coverError.set('Cover images must be 10 MB or smaller.');
      return;
    }
    this.createCoverFile.set(file);
    this.createCoverPreviewUrl.set(URL.createObjectURL(file));
  }
  clearPendingCover(): void { this.releaseCoverPreview(); this.createCoverFile.set(null); this.coverError.set(null); }
  previewExistingCover(): void { const cover = this.persistedCover(); if (cover && this.event()) this.previewCover.set(cover); }
  closeCoverPreview(): void { this.previewCover.set(null); }
  coverPreviewUrl(item: EventMedia): string | null { const id = this.event()?.id; return id && item.source_type === 'UPLOAD' ? this.service.mediaPreviewUrl(id, item.id) : null; }
  coverAccessLabel(item: EventMedia): string { return ({ STAFF_ONLY: 'Staff only', MEMBERS_ONLY: 'Members only', REGISTERED_ATTENDEES: 'Registered attendees', INVITATION_ONLY: 'Invitation only', PUBLIC: 'Public' } as Record<EventMedia['access_mode'], string>)[item.access_mode]; }
  coverTitle(item: EventMedia): string { return item.title || item.original_filename || 'Event cover image'; }
  coverFilename(item: EventMedia): string | null { return item.original_filename && item.original_filename !== this.coverTitle(item) ? item.original_filename : null; }
  coverType(item: EventMedia): string {
    const mime = item.mime_type?.toLowerCase();
    if (mime === 'image/jpeg') return 'JPEG image';
    if (mime === 'image/png') return 'PNG image';
    if (mime === 'image/webp') return 'WebP image';
    return 'Image';
  }
  coverFileSize(item: EventMedia): string { return this.formatFileSize(item.file_size); }
  retryCoverLoad(): void { const id = this.event()?.id; if (id) this.loadPersistedCover(id); }
  approveCurrentCover(): void { const cover = this.persistedCover(); if (!cover || !this.canManageConsumerContent()) return; this.form.controls.promotional_cover_media.setValue(cover.id); this.form.markAsDirty(); }
  withdrawPromotionalCover(): void { if (!this.canManageConsumerContent()) return; this.form.controls.promotional_cover_media.setValue(null); this.form.markAsDirty(); }
  ngOnDestroy(): void { this.releaseCoverPreview(); }
  submit(): void {
    if (this.mode() === 'reschedule') {
      this.submitReschedule();
      return;
    }
    if (!this.canWrite() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const pendingCover = this.createCoverFile();
    if (pendingCover && !this.canManageCover()) {
      this.coverError.set('You do not have permission to manage this event’s cover image.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const raw = this.form.getRawValue();
    const request = this.toRequest(raw);
    const currentEvent = this.event();
    const operation = this.eventId
      ? this.form.dirty ? this.service.update(this.eventId, request) : currentEvent ? of(currentEvent) : this.service.get(this.eventId)
      : this.service.create(request);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => {
        this.event.set(event);
        this.originalLocation.set(locationEditorValueFromRecord(event, this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ')));
        if (this.eventId && this.form.dirty) this.form.markAsPristine();
        const cover = this.eventId ? null : this.createCoverFile();
        if (cover) {
          this.service.addMedia(event.id, {
            file: cover, purpose: 'COVER', media_kind: 'IMAGE', title: `${event.name} cover`,
            caption: '', alt_text: '', access_mode: 'STAFF_ONLY',
          }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => { this.saving.set(false); this.clearPendingCover(); this.toast.success('Event created', 'The event details and cover image are saved.'); if (this.drawer()) this.saved.emit(event); else void this.router.navigate(['/events', event.id], { queryParams: this.returnQueryParams() }); },
            error: () => {
              this.saving.set(false);
              this.coverError.set('Event details were saved, but the cover image was not uploaded. You can add it from the Media workspace.');
              this.toast.warning('Event saved', 'The event was created, but its cover image was not uploaded. You can add it from the Media workspace.');
              if (this.drawer()) this.saved.emit(event); else void this.router.navigate(['/events', event.id], { queryParams: this.returnQueryParams('media') });
            },
          });
        } else {
          this.saving.set(false); this.toast.success(this.eventId ? 'Event updated' : 'Event created', 'The event details are saved.'); if (this.drawer()) this.saved.emit(event); else void this.router.navigate(['/events', event.id], { queryParams: this.returnQueryParams() });
        }
      },
      error: error => { this.saving.set(false); const parsed = parseApiValidationError(error); this.fieldErrors.set(parsed.fields); this.error.set(null); this.toast.error('Event could not be saved', parsed.summary || 'Review the highlighted fields and try again.'); },
    });
  }

  private submitReschedule(): void {
    const raw = this.form.getRawValue();
    if (!this.canWrite() || this.saving() || !raw.reason.trim() || !raw.start_at || (raw.end_at && raw.end_at <= raw.start_at)) {
      this.form.markAllAsTouched();
      if (!raw.reason.trim()) this.error.set('A rescheduling reason is required.');
      else if (!raw.start_at || (raw.end_at && raw.end_at <= raw.start_at)) this.error.set('Enter a valid replacement schedule.');
      return;
    }
    const id = this.rescheduleEvent()?.id ?? this.eventId;
    const startAt = this.toIso(raw.start_at);
    const endAt = raw.end_at ? this.toIso(raw.end_at) : null;
    if (!id || !startAt || (raw.end_at && !endAt)) { this.error.set('Enter a valid replacement schedule.'); return; }
    if (raw.move_agenda && !this.agendaPreview()) { this.error.set('Preview the coordinated agenda movement before saving.'); return; }
    this.saving.set(true);
    this.error.set(null);
    this.service.reschedule(id, { start_at: startAt, end_at: endAt, timezone: raw.timezone.trim(), reason: raw.reason.trim(), agenda_mode: raw.move_agenda ? 'SHIFT_AGENDA' : 'REJECT_INVALID', ...(raw.move_agenda && this.agendaPreview() ? { expected_event_schedule: this.agendaPreview()!.original_schedule, expected_agenda_revision: this.agendaPreview()!.agenda_revision ?? undefined } : {}) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => { this.saving.set(false); this.form.markAsPristine(); this.event.set(event); this.toast.success('Event rescheduled', 'The replacement schedule is saved.'); this.saved.emit(event); },
      error: error => { this.saving.set(false); const parsed = parseApiValidationError(error); this.fieldErrors.set(parsed.fields); this.error.set(null); this.toast.error('Event could not be rescheduled', parsed.summary || 'Review the highlighted fields and try again.'); },
    });
  }

  private loadPersistedCover(id: number, requestVersion = this.requestVersion): void {
    this.coverLoading.set(true); this.coverError.set(null); this.coverLoadFailed.set(false);
    this.service.listMedia(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: media => {
        if (requestVersion !== this.requestVersion || this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) { this.coverLoading.set(false); return; }
        this.persistedCover.set(media.filter(item => item.is_active && item.purpose === 'COVER').sort((a, b) => a.display_order - b.display_order || a.id - b.id)[0] ?? null);
        this.coverLoading.set(false);
        this.coverLoadFailed.set(false);
      },
      error: () => { if (requestVersion !== this.requestVersion || this.access.status() !== 'ready' || !this.access.hasCapability('EVENTS_READ')) return; this.coverLoading.set(false); this.coverLoadFailed.set(true); this.coverError.set('The current cover image could not be loaded.'); },
    });
  }

  private requestNavigation(destination: 'events' | 'media'): void {
    if (this.saving()) return;
    if (destination === 'media' && (!this.eventId || !this.canReadMedia())) return;
    if (this.hasUnsavedChanges()) {
      this.pendingNavigation.set(destination);
      this.discardOpen.set(true);
      return;
    }
    if (destination === 'media' && this.eventId) void this.router.navigate(['/events', this.eventId], { queryParams: this.returnQueryParams('media') });
    else if (this.returnContext) void this.router.navigate(this.backLink(), { queryParams: this.backQueryParams() });
    else void this.router.navigateByUrl('/events');
  }
  private releaseCoverPreview(): void { const url = this.createCoverPreviewUrl(); if (url) URL.revokeObjectURL(url); this.createCoverPreviewUrl.set(null); }
  private formatFileSize(value: number | null): string {
    if (!value) return 'Size unavailable';
    const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0;
    while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
    return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`;
  }

  private toRequest(raw: ReturnType<typeof this.form.getRawValue>): EventWriteRequest {
    if (this.drawer() && !this.eventId) {
      return { name: raw.name.trim(), start_at: raw.start_at, timezone: raw.timezone.trim() };
    }
    const location = locationWriteFields(this.locationEditorValue(), this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE'));
    const request: EventWriteRequest = {
      name: raw.name.trim(),
      short_description: raw.short_description.trim(),
      description_html: raw.description_html,
      start_at: raw.start_at,
      end_at: raw.end_at || null,
      timezone: raw.timezone.trim(),
      visibility: raw.visibility,
    };
    if (this.eventId && this.canManageConsumerContent()) {
      request.public_promotion_enabled = raw.public_promotion_enabled;
      request.promotional_summary = raw.promotional_summary.trim();
      request.promotional_cover_media = raw.promotional_cover_media;
      if (this.event()?.updated_at) request.expected_updated_at = this.event()!.updated_at;
    }
    if (!this.eventId || this.locationChanged(location)) {
      request.location_name = location.location_name;
      request.format = location.format;
      request.location_source = location.location_source;
      if (location.location_details !== undefined) request.location_details = location.location_details;
      request.venue = location.venue;
      request.venue_space = location.venue_space;
    }
    const originalCategoryId = this.originalCategoryId();
    const originalTagIds = this.originalTagIds();
    if (!this.eventId || originalCategoryId === undefined || raw.category !== originalCategoryId) {
      request.category = raw.category;
    }
    if (!this.eventId || !originalTagIds || !this.sameIds(raw.tags, originalTagIds)) {
      // The API accepts only active assignments. If a historical inactive tag
      // is retained while another tag is changed, omit that stale assignment
      // so the edit can still save and removes only the unsupported value.
      request.tags = raw.tags.filter(id => this.tags().some(tag => tag.id === id && tag.is_active));
    }
    if (this.canOnlineAccess() && this.locationChanged(location) && (location.format === 'ONLINE' || this.event()?.format === 'ONLINE')) {
      request.online_platform = location.online_platform;
      request.online_join_url = location.online_join_url;
      request.online_access_instructions = location.online_access_instructions;
    }
    return request;
  }

  private locationChanged(current: ReturnType<typeof locationWriteFields>): boolean {
    if (!this.eventId) return true;
    const original = this.originalLocation();
    if (!original) return false;
    const baseline = locationWriteFields(original, this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE'));
    return JSON.stringify(current) !== JSON.stringify(baseline);
  }

  private sameIds(left: readonly number[], right: readonly number[]): boolean {
    return left.length === right.length && left.every(id => right.includes(id));
  }

  private toIso(value: string): string | null {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  private toLocalInput(value: string): string {
    const date = new Date(value);
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
