import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { downloadProtectedMedia } from '../../core/media/download-protected-media';
import { EventActivity, EventCategory, EventMedia, EventRecord, EventSeries, EventTag, LocationFreshness, RecurrenceOccurrence } from '../../core/events/events.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventMediaComposerDrawerComponent } from './event-media-composer-drawer.component';
import { EventMediaDraft, EventMediaDraftField, EventMediaEditorDrawerComponent } from './event-media-editor-drawer.component';
import { normalizeExternalVideoReference } from './external-video-reference';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';
import { DocumentPreviewLoader } from '../../shared/ui/document-preview.component';
import { eventActivityTimeline } from './events-activity-presentation';
import { formatSeriesDateTime, formatSeriesGenerationBoundary, formatSeriesOccurrencePeriod } from './event-series-formatting';
import { SpeakerAssignmentWorkspaceComponent } from '../speakers/speaker-assignment-workspace.component';
import { EventSponsorshipSectionComponent } from './event-sponsorship-section.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';
import { hasSavedLocation, overviewAddress, overviewAddressLines, overviewArrivalInstructions, overviewLocationLabel, overviewLocationName, overviewSpaceName, overviewVenueId, overviewVenueName, recurrenceDescription } from './event-overview-presentation';

type SeriesDetailTab = 'overview' | 'media' | 'recurrence' | 'speakers' | 'sponsorships' | 'activity';

@Component({
  selector: 'app-event-series-detail-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, CrmClickableRowDirective, CrmSectionCardComponent, StatusBadgeComponent, ConfirmationDialogComponent, AuditTimelineComponent, EventMediaWorkspaceComponent, SpeakerAssignmentWorkspaceComponent, EventMediaComposerDrawerComponent, EventMediaEditorDrawerComponent, MediaPreviewDialogComponent, StateMessageComponent, EventSponsorshipSectionComponent],
  templateUrl: './event-series-detail-page.component.html',
  styleUrl: './event-series-detail-page.component.css',
})
export class EventSeriesDetailPageComponent {
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  arrangementReturnQueryParams(): Record<string, unknown> { return { event_series_id: this.id, return_context: 'event-series-sponsorships', return_series_id: this.id }; }
  readonly series = signal<EventSeries | null>(null);
  readonly preview = signal<RecurrenceOccurrence[]>([]);
  readonly generatedEvents = signal<EventRecord[]>([]);
  readonly media = signal<EventMedia[]>([]);
  readonly activity = signal<EventActivity[]>([]);
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly activityState = signal<'loading' | 'success' | 'error'>('loading');
  readonly activeTab = signal<SeriesDetailTab>('overview');
  readonly tabs: Array<{ id: SeriesDetailTab; label: string }> = [
    { id: 'overview', label: 'Overview' }, { id: 'media', label: 'Media' },
    { id: 'recurrence', label: 'Occurrences' }, { id: 'speakers', label: 'Speakers' }, { id: 'sponsorships', label: 'Sponsorships' }, { id: 'activity', label: 'Activity history' },
  ];
  readonly mediaDrafts = signal<Record<number, EventMediaDraft>>({});
  readonly editingMedia = signal<EventMedia | null>(null);
  readonly mediaEditingBusyId = signal<number | null>(null);
  readonly mediaError = signal<string | null>(null);
  readonly previewMedia = signal<EventMedia | null>(null);
  readonly previewError = signal(false);
  readonly loading = signal(true);
  readonly applying = signal(false);
  readonly mediaReordering = signal(false);
  readonly mediaDownloadingId = signal<number | null>(null);
  readonly composerPurpose = signal<EventMedia['purpose'] | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly selectedFilePreviewUrl = signal<string | null>(null);
  readonly mediaSaving = signal(false);
  readonly mediaComposerError = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);
  readonly locationNavigationUrl = signal<string | null>(null);
  readonly locationFreshness = signal<LocationFreshness | null>(null);
  readonly generationLimit = signal(100);
  readonly confirmGeneration = signal(false);
  readonly confirmMediaId = signal<number | null>(null);
  readonly mediaRemovalBusy = signal(false);
  private readonly pdfLoaders = new Map<number, DocumentPreviewLoader>();
  private readonly pdfRequests = new Set<AbortController>();
  private requestVersion = 0;
  private activityRequestVersion = 0;
  private activityInFlight = false;
  private activityStale = true;
  private accessRecoveryPending = false;
  private mediaDownloadVersion = 0;
  private readonly mediaRequests = new Set<AbortController>();

  readonly mediaForm = this.fb.nonNullable.group({
    source_type: ['UPLOAD' as 'UPLOAD' | 'EXTERNAL'],
    purpose: ['GALLERY' as 'COVER' | 'GALLERY'],
    media_kind: ['IMAGE' as 'IMAGE' | 'VIDEO'],
    title: [''], caption: [''], alt_text: [''], access_mode: ['STAFF_ONLY' as EventMedia['access_mode']],
    external_provider: ['YOUTUBE'], external_video_id: [''],
  });

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');
  readonly canManageSeriesMedia = () => this.access.hasCapability('EVENTS_MEDIA_MANAGE') && !!this.series()?.is_active;

  constructor() {
    this.activeTab.set(this.initialTabFromRoute());
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.canRead()) untracked(() => {
        this.accessRecoveryPending = true;
        this.requestVersion++;
        this.cancelPdfRequests(); this.pdfLoaders.clear();
        this.series.set(null);
        if (this.preview().length) this.preview.set([]);
        if (this.generatedEvents().length) this.generatedEvents.set([]);
        if (this.media().length) this.media.set([]);
        if (this.activity().length) this.activity.set([]);
        this.activityRequestVersion++; this.activityInFlight = false; this.activityStale = true;
        this.activityState.set('loading');
        this.confirmMediaId.set(null); this.mediaRemovalBusy.set(false);
        this.mediaDrafts.set({}); this.editingMedia.set(null); this.mediaEditingBusyId.set(null);
        this.composerPurpose.set(null); this.clearSelectedFile(); this.mediaSaving.set(false);
        this.mediaDownloadingId.set(null);
        this.mediaDownloadVersion++; this.cancelMediaRequests();
        this.previewMedia.set(null); this.previewError.set(false);
        this.confirmGeneration.set(false); this.applying.set(false);
        this.mediaError.set(null); this.operationError.set(null);
        if (this.categories().length) this.categories.set([]);
        if (this.tags().length) this.tags.set([]);
        this.loading.set(false);
        this.error.set(ready ? 'You do not have permission to view this Event Series.' : null);
      });
      else if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => this.load());
      }
    });
    this.destroyRef.onDestroy(() => { this.cancelPdfRequests(); this.cancelMediaRequests(); this.pdfLoaders.clear(); this.clearSelectedFile(); });
    this.load();
  }

  load(): void {
    if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view this Event Series.'); return; }
    const version = ++this.requestVersion;
    this.locationNavigationUrl.set(null);
    this.locationFreshness.set(null);
    this.activityStale = true;
    this.loading.set(true); this.error.set(null); this.operationError.set(null);
    forkJoin({ series: this.service.listSeries(), preview: this.service.recurrencePreview(this.id), events: this.service.list(), media: this.service.listSeriesMedia(this.id) })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => {
          if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return;
          const seriesRows = Array.isArray(result.series) ? result.series : result.series.results;
          const series = seriesRows.find(item => item.id === this.id) ?? null;
          this.series.set(series);
          if (series) this.loadLocationMeta(version, series);
          this.preview.set(result.preview);
          this.generatedEvents.set(result.events.filter(event => event.series === this.id));
          this.media.set(result.media);
          this.mediaDrafts.set(Object.fromEntries(result.media.map(item => [item.id, this.toMediaDraft(item)])));
          this.mediaError.set(null);
          this.loading.set(false);
          if (this.activeTab() === 'activity') this.loadActivity();
          this.loadClassification(version);
          if (!series) this.error.set('The Event Series could not be found.');
        },
        error: () => { if (version !== this.requestVersion || !this.canRead()) return; this.error.set('The Event Series details could not be loaded.'); this.mediaError.set('Series media could not be loaded.'); this.loading.set(false); },
      });
  }

  private loadClassification(requestVersion: number): void {
    forkJoin({
      categories: this.service.listCategories().pipe(catchError(() => of([] as EventCategory[]))),
      tags: this.service.listTags().pipe(catchError(() => of([] as EventTag[]))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ categories, tags }) => {
      if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return;
      this.categories.set(categories);
      this.tags.set(tags);
    });
  }

  categoryName(series: EventSeries): string {
    if (series.category === null) return 'Not assigned';
    return this.categories().find(category => category.id === series.category)?.name ?? 'Assigned category';
  }

  tagNames(series: EventSeries): string[] {
    return (series.tags ?? []).map(id => this.tags().find(tag => tag.id === id)?.name ?? `Tag ${id}`);
  }

  private loadLocationMeta(requestVersion: number, series: EventSeries): void {
    this.locationNavigationUrl.set(null);
    this.locationFreshness.set(null);
    this.service.locationNavigation(this.id, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.locationNavigationUrl.set(value.available ? value.url : null); } });
    if (series.is_active && hasSavedLocation(series)) {
      this.service.locationFreshness(this.id, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: value => { if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.locationFreshness.set(value.eligible ? value : null); },
        error: () => { if (requestVersion === this.requestVersion) this.locationFreshness.set(null); },
      });
    }
  }

  selectTab(tab: SeriesDetailTab): void { this.activeTab.set(tab); if (tab === 'activity' && this.activityStale) this.loadActivity(); }
  private initialTabFromRoute(): SeriesDetailTab {
    const requested = this.route.snapshot.queryParamMap?.get('tab');
    return requested === 'media' || requested === 'recurrence' || requested === 'speakers' || requested === 'sponsorships' || requested === 'activity' ? requested : 'overview';
  }
  loadActivity(): void {
    if (!this.canRead() || this.activityInFlight) return;
    const requestVersion = this.requestVersion;
    const activityVersion = ++this.activityRequestVersion;
    this.activityInFlight = true;
    this.activityState.set('loading');
    this.service.listSeriesActivity(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: entries => {
        if (activityVersion !== this.activityRequestVersion) return;
        this.activityInFlight = false;
        if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return;
        this.activity.set(entries); this.activityState.set('success'); this.activityStale = false;
      },
      error: () => {
        if (requestVersion === this.requestVersion && activityVersion === this.activityRequestVersion) { this.activityInFlight = false; this.activityState.set('error'); }
      },
    });
  }
  activityTimeline(): AuditTimelineEvent[] { return this.activity().map(entry => eventActivityTimeline(entry, 'series')); }
  activityErrorMessage(): string | null { return this.activityState() === 'error' ? 'Activity history could not be loaded.' : null; }
  private markActivityStale(): void { this.activityStale = true; if (this.activeTab() === 'activity') this.loadActivity(); }

  applyOccurrences(): void {
    if (!this.canManage() || this.applying()) return;
    this.confirmGeneration.set(false);
    this.applying.set(true); this.operationError.set(null);
    this.service.generateOccurrences(this.id, this.generationLimit()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: events => { if (!this.canRead() || !this.canManage() || this.access.status() !== 'ready') return; this.applying.set(false); this.toast.success('Events generated', `${events.length} new Event${events.length === 1 ? '' : 's'} generated.`); this.load(); },
      error: () => { this.applying.set(false); this.toast.error('Events could not be generated', 'Check the generation boundary and your permissions, then try again.'); },
    });
  }

  requestApplyOccurrences(): void { if (this.canManage() && !this.applying() && this.hasOccurrencesToGenerate()) this.confirmGeneration.set(true); }
  cancelApplyOccurrences(): void { if (!this.applying()) this.confirmGeneration.set(false); }

  setLimit(value: string): void { const parsed = Number(value); if (Number.isFinite(parsed)) this.generationLimit.set(Math.min(100, Math.max(1, Math.floor(parsed)))); }
  scheduledOccurrenceCount(): number { return this.preview().length; }
  generatedOccurrenceCount(): number { return this.preview().filter(occurrence => !!this.eventFor(occurrence)).length; }
  awaitingGenerationCount(): number { return Math.max(0, this.scheduledOccurrenceCount() - this.generatedOccurrenceCount()); }
  hasOccurrencesToGenerate(): boolean { return this.awaitingGenerationCount() > 0; }
  showGenerationLimit(): boolean { return this.scheduledOccurrenceCount() > 25; }
  occurrenceStatus(occurrence: RecurrenceOccurrence): string { return this.eventFor(occurrence) ? 'Generated' : 'Awaiting generation'; }
  occurrenceStatusTone(occurrence: RecurrenceOccurrence): StatusBadgeTone { return this.eventFor(occurrence) ? 'success' : 'neutral'; }
  occurrencePeriod(occurrence: RecurrenceOccurrence): { date: string; time: string } { return formatSeriesOccurrencePeriod(occurrence.start_at, occurrence.end_at, this.series()?.timezone) ?? { date: 'Date unavailable', time: 'Time unavailable' }; }

  recurrenceLabel(): string {
    const series = this.series();
    if (!series) return '';
    try {
      const rule = JSON.parse(series.recurrence_rule) as { frequency?: string; interval?: number };
      const frequency = rule.frequency === 'ANNUALLY' ? 'year' : rule.frequency === 'MONTHLY' ? 'month' : 'week';
      return `Every ${rule.interval || 1} ${frequency}${rule.interval === 1 ? '' : 's'}`;
    } catch { return 'Recurrence rule unavailable'; }
  }

  recurrenceDescription(): string { const item = this.series(); return item ? recurrenceDescription(item) : ''; }
  generationBoundaryLabel(item: EventSeries): string { return formatSeriesGenerationBoundary(item.generation_until, item.timezone) ?? 'Not set'; }
  locationLabel(item: EventSeries): string { return overviewLocationLabel(item); }
  locationName(item: EventSeries): string { return overviewLocationName(item); }
  locationAddressLines(item: EventSeries): string[] { return overviewAddressLines(item); }
  venueName(item: EventSeries): string { return overviewVenueName(item); }
  spaceName(item: EventSeries): string { return overviewSpaceName(item); }
  locationAddress(item: EventSeries): string { return overviewAddress(item); }
  arrivalInstructions(item: EventSeries): string { return overviewArrivalInstructions(item); }
  venueId(item: EventSeries): number | null { return overviewVenueId(item); }
  mediaByPurpose(purpose: EventMedia['purpose']): EventMedia[] { return this.media().filter(item => item.purpose === purpose); }

  eventFor(occurrence: RecurrenceOccurrence): EventRecord | undefined {
    return this.generatedEvents().find(event => event.series_occurrence_key === occurrence.occurrence_key);
  }

  mediaPreviewUrl(item: EventMedia): string | null {
    if (item.source_type === 'UPLOAD') return this.service.seriesMediaPreviewUrl(this.id, item.id);
    if (item.external_provider === 'YOUTUBE') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.external_video_id)}?rel=0`;
    if (item.external_provider === 'VIMEO') return `https://player.vimeo.com/video/${encodeURIComponent(item.external_video_id)}`;
    return null;
  }
  pdfPreviewLoader(item: EventMedia): DocumentPreviewLoader | null {
    if (!this.isPdfUpload(item)) return null;
    const existing = this.pdfLoaders.get(item.id);
    if (existing) return existing;
    const loader: DocumentPreviewLoader = async signal => {
      if (!this.canRead() || this.access.status() !== 'ready') throw { status: 403 };
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) controller.abort();
      this.pdfRequests.add(controller);
      try { return await firstValueFrom(this.service.seriesMediaPreviewData(this.id, item.id, controller.signal)); }
      finally { signal.removeEventListener('abort', abort); this.pdfRequests.delete(controller); }
    };
    this.pdfLoaders.set(item.id, loader);
    return loader;
  }
  private isPdfUpload(item: EventMedia): boolean {
    return item.source_type === 'UPLOAD' && (
      item.media_kind === 'DOCUMENT'
      || item.mime_type?.toLowerCase() === 'application/pdf'
      || item.original_filename?.toLowerCase().endsWith('.pdf')
      || item.purpose === 'RESOURCE'
    );
  }

  openMediaPreview(item: EventMedia): void { if (!this.canRead()) return; this.cancelPdfRequests(); this.previewError.set(false); this.previewMedia.set(item); }
  openMediaComposer(purpose: EventMedia['purpose']): void {
    if ((purpose !== 'COVER' && purpose !== 'GALLERY') || !this.canManageSeriesMedia()) return;
    this.clearSelectedFile(); this.mediaComposerError.set(null); this.composerPurpose.set(purpose);
    this.mediaForm.reset({ source_type: 'UPLOAD', purpose, media_kind: 'IMAGE', title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', external_provider: 'YOUTUBE', external_video_id: '' });
    this.updateExternalVideoValidation();
  }
  closeMediaComposer(): void { if (!this.mediaSaving()) { this.composerPurpose.set(null); this.clearSelectedFile(); } }
  mediaSourceChanged(source: 'UPLOAD' | 'EXTERNAL'): void {
    this.clearSelectedFile(); this.mediaForm.controls.source_type.setValue(source);
    if (source === 'EXTERNAL') {
      this.mediaForm.controls.media_kind.setValue('VIDEO');
      if (!['YOUTUBE', 'VIMEO'].includes(this.mediaForm.controls.external_provider.value)) this.mediaForm.controls.external_provider.setValue('YOUTUBE');
    }
    else { this.mediaForm.controls.media_kind.setValue('IMAGE'); this.mediaForm.controls.external_provider.setValue(''); this.mediaForm.controls.external_video_id.setValue(''); }
    this.mediaComposerError.set(null); this.updateExternalVideoValidation();
  }
  mediaKindChanged(kind: EventMedia['media_kind']): void {
    this.clearSelectedFile(); this.mediaForm.controls.media_kind.setValue(kind as 'IMAGE' | 'VIDEO');
    this.mediaForm.controls.external_provider.setValue(''); this.mediaForm.controls.external_video_id.setValue('');
    this.mediaComposerError.set(null); this.updateExternalVideoValidation();
  }
  mediaProviderChanged(provider: 'YOUTUBE' | 'VIMEO'): void {
    this.mediaForm.controls.external_provider.setValue(provider); this.mediaForm.controls.external_video_id.setValue(''); this.updateExternalVideoValidation();
  }
  private updateExternalVideoValidation(): void {
    const external = this.mediaForm.controls.source_type.value === 'EXTERNAL';
    const reference = this.mediaForm.controls.external_video_id;
    const provider = this.mediaForm.controls.external_provider;
    if (external) {
      reference.setValidators([Validators.required, control => normalizeExternalVideoReference(provider.value as 'YOUTUBE' | 'VIMEO', String(control.value ?? '')) ? null : { externalVideoReference: true }]);
      provider.setValidators([Validators.required, Validators.pattern(/^(YOUTUBE|VIMEO)$/)]);
    } else { reference.clearValidators(); provider.clearValidators(); }
    reference.updateValueAndValidity({ emitEvent: false }); provider.updateValueAndValidity({ emitEvent: false });
  }
  normalizedExternalVideoId(): string | null { return normalizeExternalVideoReference(this.mediaForm.controls.external_provider.value as 'YOUTUBE' | 'VIMEO', this.mediaForm.controls.external_video_id.value); }
  mediaUploadAccept(): string { return this.mediaForm.controls.media_kind.value === 'VIDEO' ? 'video/mp4' : 'image/jpeg,image/png,image/webp'; }
  mediaUploadDescription(): string { return this.mediaForm.controls.media_kind.value === 'VIDEO' ? 'MP4 video · Videos up to 100 MB' : 'JPEG, PNG or WebP · Images up to 10 MB'; }
  setSelectedFile(file: File | null): void {
    this.clearSelectedFile(); this.selectedFile.set(file);
    if (file?.type.startsWith('image/') || file?.type.startsWith('video/')) this.selectedFilePreviewUrl.set(URL.createObjectURL(file));
  }
  clearSelectedFile(): void { const url = this.selectedFilePreviewUrl(); if (url) URL.revokeObjectURL(url); this.selectedFilePreviewUrl.set(null); this.selectedFile.set(null); }
  submitMedia(): void {
    if (!this.canManageSeriesMedia() || this.mediaSaving()) return;
    const raw = this.mediaForm.getRawValue();
    const externalId = raw.source_type === 'EXTERNAL' ? this.normalizedExternalVideoId() : null;
    const file = this.selectedFile();
    if (raw.source_type === 'UPLOAD' && !file) { this.mediaComposerError.set('Choose a file to upload.'); return; }
    if (raw.source_type === 'EXTERNAL' && !externalId) { this.mediaForm.controls.external_video_id.markAsTouched(); this.mediaForm.controls.external_video_id.updateValueAndValidity(); return; }
    if (raw.source_type === 'EXTERNAL' && !['YOUTUBE', 'VIMEO'].includes(raw.external_provider)) { this.mediaForm.controls.external_provider.markAsTouched(); return; }
    this.mediaSaving.set(true); this.mediaComposerError.set(null);
    const purpose = raw.purpose;
    const sourceType = purpose === 'COVER' ? 'UPLOAD' : raw.source_type;
    this.service.addSeriesMedia(this.id, { ...(sourceType === 'UPLOAD' ? { file: file ?? undefined } : {}), purpose, media_kind: purpose === 'COVER' ? 'IMAGE' : sourceType === 'EXTERNAL' ? 'VIDEO' : raw.media_kind, title: raw.title, caption: raw.caption, ...(purpose === 'COVER' || (raw.media_kind === 'IMAGE' && sourceType === 'UPLOAD') ? { alt_text: raw.alt_text } : {}), access_mode: raw.access_mode, ...(sourceType === 'EXTERNAL' ? { external_provider: raw.external_provider, external_video_id: externalId! } : {}) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: created => {
        if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') { this.mediaSaving.set(false); return; }
        this.media.update(items => [...items, created]); this.mediaDrafts.update(drafts => ({ ...drafts, [created.id]: this.toMediaDraft(created) }));
        this.markActivityStale();
        this.mediaSaving.set(false); this.composerPurpose.set(null); this.clearSelectedFile();
        this.toast.success(raw.source_type === 'EXTERNAL' ? 'Video added' : 'Media added');
      },
      error: () => { if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') return; this.mediaSaving.set(false); this.mediaComposerError.set('The media item could not be added. Check its type, size and metadata.'); },
    });
  }
  openMediaEditor(item: EventMedia): void { if (this.canManageSeriesMedia()) this.editingMedia.set(item); }
  previewMediaFromEditor(item: EventMedia): void { if (this.mediaEditingBusyId()) return; this.editingMedia.set(null); this.openMediaPreview(item); }
  closeMediaEditor(): void { if (!this.mediaEditingBusyId()) this.editingMedia.set(null); }
  mediaDraft(id: number): EventMediaDraft {
    return this.mediaDrafts()[id] ?? (this.media().find(item => item.id === id) ? this.toMediaDraft(this.media().find(item => item.id === id)!) : { title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', display_order: 0 });
  }
  updateMediaDraft(id: number, field: EventMediaDraftField, value: string): void {
    const existing = this.mediaDraft(id);
    this.mediaDrafts.update(drafts => ({ ...drafts, [id]: { ...existing, [field]: field === 'access_mode' ? value as EventMedia['access_mode'] : value } }));
  }
  saveMediaDetails(item: EventMedia): void {
    if (!this.canManageSeriesMedia() || this.mediaEditingBusyId() !== null) return;
    const draft = this.mediaDraft(item.id);
    this.mediaEditingBusyId.set(item.id);
    this.service.updateSeriesMedia(this.id, item.id, { expected_revision: item.revision, title: draft.title, caption: draft.caption, alt_text: draft.alt_text, access_mode: draft.access_mode }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') { this.mediaEditingBusyId.set(null); return; }
        this.media.update(items => items.map(current => current.id === updated.id ? { ...updated } : current));
        this.mediaDrafts.update(drafts => ({ ...drafts, [updated.id]: this.toMediaDraft(updated) }));
        this.mediaEditingBusyId.set(null); this.editingMedia.set(null);
        this.markActivityStale();
        this.toast.success('Media updated', 'The Event Series media details have been saved.');
      },
      error: () => { if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') return; this.mediaEditingBusyId.set(null); this.toast.error('Media not updated', 'The media details could not be saved. Your changes are still available in the editor.'); },
    });
  }
  downloadResource(item: EventMedia): void {
    if (!this.canRead() || this.access.status() !== 'ready' || item.purpose !== 'RESOURCE' || item.source_type !== 'UPLOAD' || this.mediaDownloadingId() !== null) return;
    const downloadVersion = ++this.mediaDownloadVersion;
    const controller = new AbortController();
    this.mediaRequests.add(controller);
    this.mediaDownloadingId.set(item.id);
    this.service.seriesMediaPreviewData(this.id, item.id, controller.signal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        if (downloadVersion !== this.mediaDownloadVersion || !this.canRead() || this.access.status() !== 'ready') return;
        try { downloadProtectedMedia(data, item.original_filename || item.title || 'series-resource', item.mime_type); }
        catch { this.toast.error('Download failed', 'The resource could not be prepared for download.'); }
        finally { this.mediaRequests.delete(controller); this.mediaDownloadingId.set(null); }
      },
      error: () => {
        if (downloadVersion !== this.mediaDownloadVersion || !this.canRead() || this.access.status() !== 'ready') return;
        this.mediaDownloadingId.set(null);
        this.mediaRequests.delete(controller);
        this.toast.error('Download unavailable', 'This resource could not be retrieved with your current access.');
      },
    });
  }
  moveMedia(item: EventMedia, direction: 'up' | 'down'): void {
    if (!this.canManageSeriesMedia() || this.mediaReordering() || item.purpose !== 'GALLERY') return;
    const ordered = this.media().filter(value => value.purpose === 'GALLERY').sort((a, b) => a.display_order - b.display_order || a.id - b.id);
    const index = ordered.findIndex(value => value.id === item.id);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    const requestVersion = this.requestVersion;
    this.mediaReordering.set(true);
    this.service.updateSeriesMedia(this.id, item.id, { expected_revision: item.revision, display_order: target }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (requestVersion !== this.requestVersion || !this.canManageSeriesMedia() || this.access.status() !== 'ready') { this.mediaReordering.set(false); return; }
        const reordered = [...ordered];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(target, 0, moved);
        const positions = new Map(reordered.map((mediaItem, position) => [mediaItem.id, position]));
        this.media.update(items => items.map(mediaItem => positions.has(mediaItem.id) ? { ...mediaItem, display_order: positions.get(mediaItem.id)! } : mediaItem));
        this.markActivityStale();
        this.service.listSeriesMedia(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: media => {
            if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.media.set(media);
            this.mediaReordering.set(false);
            this.toast.success('Gallery reordered', 'The new media order has been saved.');
          },
          error: () => {
            this.mediaReordering.set(false);
            this.toast.error('Gallery updated', 'The order was saved, but the gallery could not be refreshed.');
          },
        });
      },
      error: () => {
        this.mediaReordering.set(false);
        this.toast.error('Gallery order not saved', 'The media order could not be changed. Your existing order has been kept.');
      },
    });
  }
  requestMediaRemoval(mediaId: number): void { if (this.canManageSeriesMedia() && !this.mediaRemovalBusy()) this.confirmMediaId.set(mediaId); }
  confirmMediaRemoval(): void {
    const mediaId = this.confirmMediaId();
    if (mediaId === null || !this.canManageSeriesMedia() || this.mediaRemovalBusy()) return;
    this.mediaRemovalBusy.set(true);
    const media = this.media().find(item => item.id === mediaId);
    if (!media) { this.mediaRemovalBusy.set(false); return; }
    this.service.removeSeriesMedia(this.id, mediaId, media.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
          if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') {
            this.mediaRemovalBusy.set(false);
            return;
          }
        this.media.update(items => items.filter(item => item.id !== mediaId));
        this.mediaDrafts.update(drafts => { const next = { ...drafts }; delete next[mediaId]; return next; });
        this.confirmMediaId.set(null); this.mediaRemovalBusy.set(false); this.markActivityStale();
        this.toast.success('Media removed', 'The item is no longer part of this Event Series’ active media.');
      },
      error: error => { this.mediaRemovalBusy.set(false); this.toast.error('Media not removed', error?.status === 409 ? 'This media item changed elsewhere. Refresh it and try again.' : 'The media item could not be removed.'); },
    });
  }
  cancelMediaRemoval(): void { if (!this.mediaRemovalBusy()) this.confirmMediaId.set(null); }
  confirmedMedia(): EventMedia | null { const id = this.confirmMediaId(); return id === null ? null : this.media().find(item => item.id === id) ?? null; }
  mediaDisplayName(item: EventMedia): string { return item.title.trim() || item.original_filename.trim() || (item.external_provider ? `${item.external_provider} video` : 'Untitled media'); }
  closeMediaPreview(): void { this.cancelPdfRequests(); this.previewMedia.set(null); }
  private cancelPdfRequests(): void { for (const request of this.pdfRequests) request.abort(); this.pdfRequests.clear(); }
  private cancelMediaRequests(): void { for (const request of this.mediaRequests) request.abort(); this.mediaRequests.clear(); }
  private toMediaDraft(item: EventMedia): EventMediaDraft { return { title: item.title, caption: item.caption, alt_text: item.alt_text, access_mode: item.access_mode, display_order: item.display_order }; }
}
