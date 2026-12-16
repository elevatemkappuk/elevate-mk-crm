import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, effect, inject, OnDestroy, signal, untracked, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { EventsService } from '../../core/events/events.service';
import { EventActivity, EventActivityCategory, EventMedia, EventRecord, EventStatus, LocationFreshness, PublicationSchedule } from '../../core/events/events.types';
import { downloadProtectedMedia } from '../../core/media/download-protected-media';
import { AuditTimelineEvent, AuditTimelineComponent } from '../../shared/ui/audit-timeline.component';
import { ConfirmationContextItem, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { DocumentPreviewLoader } from '../../shared/ui/document-preview.component';
import { ToastService } from '../../shared/ui/toast.service';
import { CrmActionMenuDirective } from '../../shared/ui/crm-action-menu.directive';
import { EventMediaComposerDrawerComponent } from './event-media-composer-drawer.component';
import { EventMediaDraft, EventMediaDraftField, EventMediaEditorDrawerComponent } from './event-media-editor-drawer.component';
import { normalizeExternalVideoReference } from './external-video-reference';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';
import { EventWriteDrawerComponent } from './event-write-drawer.component';
import { SpeakerAssignmentWorkspaceComponent } from '../speakers/speaker-assignment-workspace.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';
import { eventActivityActionLabel, eventActivityTimeline } from './events-activity-presentation';
import { EventCompletionSectionComponent } from './event-completion-section.component';
import { EventSponsorshipSectionComponent } from './event-sponsorship-section.component';
import { eventReturnQueryParams, EventReturnContext, readEventReturnContext } from './event-navigation-context';
import { eventDuration, hasSavedLocation, overviewAddress, overviewAddressLines, overviewArrivalInstructions, overviewLocationLabel, overviewLocationName, overviewSpaceName, overviewVenueId, overviewVenueName } from './event-overview-presentation';
import { EventAgendaWorkspaceComponent } from './event-agenda-workspace.component';
import { EventParticipantsSectionComponent } from './event-participants-section.component';

type ConfirmAction = 'publish' | 'unpublish' | 'cancel' | 'postpone' | 'reinstate' | 'archive' | 'restore' | 'delete' | 'removeMedia' | 'cancelSchedule' | null;
type DetailTab = 'overview' | 'participants' | 'media' | 'publication' | 'agenda' | 'speakers' | 'sponsorships' | 'activity';

@Component({
  selector: 'app-event-detail-page',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, ConfirmationDialogComponent, CrmSectionCardComponent, EventMediaWorkspaceComponent, EventAgendaWorkspaceComponent, EventParticipantsSectionComponent, SpeakerAssignmentWorkspaceComponent, EventMediaComposerDrawerComponent, EventMediaEditorDrawerComponent, EventWriteDrawerComponent, MediaPreviewDialogComponent, StateMessageComponent, StatusBadgeComponent, AuditTimelineComponent, EventCompletionSectionComponent, EventSponsorshipSectionComponent, CrmActionMenuDirective],
  templateUrl: './event-detail-page.component.html',
  styleUrl: './event-detail-page.component.css',
})
export class EventDetailPageComponent implements OnDestroy {
  @ViewChild('actionsMenu') private actionsMenu?: ElementRef<HTMLDetailsElement>;
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly id = Number(this.route.snapshot.paramMap.get('id'));

  readonly event = signal<EventRecord | null>(null);
  readonly activeTab = signal<DetailTab>('overview');
  readonly tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'overview', label: 'Overview' }, { id: 'participants', label: 'Participants' }, { id: 'media', label: 'Media' },
    { id: 'publication', label: 'Publication' }, { id: 'agenda', label: 'Agenda' }, { id: 'speakers', label: 'Speakers' }, { id: 'sponsorships', label: 'Sponsorships' }, { id: 'activity', label: 'Activity history' },
  ];
  readonly media = signal<EventMedia[]>([]);
  readonly mediaState = signal<'loading' | 'success' | 'error'>('loading');
  readonly schedules = signal<PublicationSchedule[]>([]);
  readonly scheduleState = signal<'loading' | 'success' | 'error'>('loading');
  readonly scheduleError = signal<string | null>(null);
  readonly activity = signal<EventActivity[]>([]);
  readonly activityCount = signal(0);
  readonly activityPage = signal(1);
  readonly activityPageSize = signal<10 | 25 | 50>(25);
  readonly activityPageSizes: Array<10 | 25 | 50> = [10, 25, 50];
  readonly activitySearch = signal('');
  readonly activityCategory = signal<EventActivityCategory | ''>('');
  readonly activityNext = signal<string | null>(null);
  readonly activityPrevious = signal<string | null>(null);
  readonly activityState = signal<'loading' | 'success' | 'error'>('loading');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);
  readonly publicationError = signal<string | null>(null);
  readonly locationNavigationUrl = signal<string | null>(null);
  readonly locationFreshness = signal<LocationFreshness | null>(null);
  readonly returnContext: EventReturnContext | null = readEventReturnContext(this.route.snapshot.queryParamMap);
  readonly saving = signal(false);
  readonly mediaSaving = signal(false);
  readonly mediaError = signal<string | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly selectedFilePreviewUrl = signal<string | null>(null);
  readonly mediaDrafts = signal<Record<number, EventMediaDraft>>({});
  readonly mediaBusyId = signal<number | null>(null);
  readonly mediaDownloadingId = signal<number | null>(null);
  readonly confirmOpen = signal(false);
  readonly confirmBusy = signal(false);
  readonly confirmAction = signal<ConfirmAction>(null);
  readonly confirmReason = signal('');
  readonly confirmMediaId = signal<number | null>(null);
  readonly confirmScheduleId = signal<number | null>(null);
  readonly rescheduleOpen = signal(false);
  private requestVersion = 0;
  private activityRequestVersion = 0;
  private activityInFlight = false;
  private activityStale = true;
  private accessRecoveryPending = false;
  private mediaDownloadVersion = 0;
  private readonly mediaRequests = new Set<AbortController>();
  private readonly pdfLoaders = new Map<number, DocumentPreviewLoader>();
  private readonly pdfRequests = new Set<AbortController>();
  readonly composerPurpose = signal<EventMedia['purpose'] | null>(null);
  readonly editingMedia = signal<EventMedia | null>(null);
  readonly previewMedia = signal<EventMedia | null>(null);
  readonly previewError = signal(false);
  onCompletionChanged(item: EventRecord): void { this.event.set(item); this.loadActivity(); }

  readonly mediaForm = this.fb.nonNullable.group({
    source_type: ['UPLOAD' as 'UPLOAD' | 'EXTERNAL'],
    purpose: ['GALLERY' as 'COVER' | 'GALLERY' | 'RESOURCE', Validators.required],
    media_kind: ['IMAGE' as 'IMAGE' | 'VIDEO' | 'DOCUMENT', Validators.required],
    title: [''], caption: [''], alt_text: [''], access_mode: ['STAFF_ONLY' as EventMedia['access_mode']],
    external_provider: ['YOUTUBE'], external_video_id: [''],
  });
  readonly scheduleForm = this.fb.nonNullable.group({ action: ['PUBLISH' as 'PUBLISH' | 'UNPUBLISH'], execute_at: ['', Validators.required] });

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canEdit = () => this.access.hasCapability('EVENTS_EDIT') && !this.event()?.is_archived;
  readonly canPublish = () => this.access.hasCapability('EVENTS_PUBLISH') && !this.event()?.is_archived && !['CANCELLED', 'COMPLETED', 'POSTPONED'].includes(this.event()?.status ?? '');
  readonly canCancel = () => this.access.hasCapability('EVENTS_CANCEL') && !this.event()?.is_archived;
  readonly canReinstate = () => this.access.hasCapability('EVENTS_CANCEL') && this.event()?.status === 'CANCELLED' && !this.event()?.is_archived && !!this.event()?.start_at && new Date(this.event()!.start_at).getTime() > Date.now();
  readonly canArchive = () => this.access.hasCapability('EVENTS_ARCHIVE') && !this.event()?.is_archived;
  readonly canRestore = () => this.access.hasCapability('EVENTS_RESTORE') && !!this.event()?.is_archived;
  readonly canDelete = () => this.access.hasCapability('EVENTS_DELETE') && this.isDeletableDraft(this.event());
  readonly canComplete = () => {
    const current = this.event();
    if (!current || !this.access.hasCapability('EVENTS_EDIT') || current.status !== 'SCHEDULED' || current.is_archived) return false;
    const eligibilityTime = current.end_at ?? current.start_at;
    return new Date(eligibilityTime).getTime() <= Date.now();
  };
  readonly canManageMedia = () => this.access.hasCapability('EVENTS_MEDIA_MANAGE') && !this.event()?.is_archived;
  readonly canReschedule = () => !!this.event() && this.event()!.status === 'POSTPONED' && this.access.hasCapability('EVENTS_EDIT') && this.access.hasCapability('EVENTS_CANCEL') && !this.event()!.is_archived;
  readonly hasAvailableActions = () => {
    const current = this.event();
    return (!!current && this.canPublish() && (current.publication_status === 'UNPUBLISHED' || current.publication_status === 'PUBLISHED'))
      || (!!current && this.canCancel() && current.status === 'SCHEDULED')
      || this.canReinstate()
      || this.canArchive() || this.canRestore() || this.canDelete() || this.canComplete();
  };
  closeActionsMenu(): void { if (this.actionsMenu) this.actionsMenu.nativeElement.open = false; }

  constructor() {
    this.activeTab.set(this.initialTabFromRoute());
    this.updateExternalVideoValidation();
    effect(() => {
      const accessReady = this.access.status() === 'ready';
      if (!accessReady || !this.canRead()) {
        this.accessRecoveryPending = true;
        untracked(() => {
        this.requestVersion += 1;
        this.cancelPdfRequests();
        this.pdfLoaders.clear();
        this.event.set(null);
        if (this.media().length) this.media.set([]);
        this.mediaDownloadingId.set(null);
        this.mediaDownloadVersion++; this.cancelMediaRequests();
        if (this.schedules().length) this.schedules.set([]);
        if (this.activity().length) this.activity.set([]);
        this.activityRequestVersion++;
        this.activityInFlight = false;
        this.activityStale = true;
        this.activityState.set('loading');
        if (Object.keys(this.mediaDrafts()).length) this.mediaDrafts.set({});
        this.clearSelectedFile();
        this.previewMedia.set(null);
        this.composerPurpose.set(null);
        this.editingMedia.set(null);
        this.confirmOpen.set(false);
        this.loading.set(false);
        this.error.set(accessReady ? 'You do not have permission to view this event.' : null);
        });
      } else if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => this.load());
      }
    });
    effect(() => { this.event(); this.canPublish(); this.canCancel(); this.canReinstate(); this.canArchive(); this.canRestore(); this.canDelete(); this.canComplete(); if (!this.hasAvailableActions()) untracked(() => this.closeActionsMenu()); if (!this.canRead()) untracked(() => this.confirmAction.set(null)); });
    this.load();
  }

  load(): void {
    if (!Number.isInteger(this.id) || this.id < 1) {
      this.loading.set(false);
      this.error.set('The event URL is invalid.');
      return;
    }
    if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view this event.'); return; }
    const requestVersion = ++this.requestVersion;
    this.locationNavigationUrl.set(null);
    this.locationFreshness.set(null);
    this.activityStale = true;
    this.loading.set(true); this.error.set(null); this.operationError.set(null);
    this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => { if (requestVersion !== this.requestVersion || !this.canRead()) return; this.event.set({ ...event, tag_names: event.tag_names ?? [] }); this.loading.set(false); this.loadLocationMeta(requestVersion, event); this.loadMedia(); this.loadSchedules(); if (this.activeTab() === 'activity') this.loadActivity(); },
      error: (error: HttpErrorResponse) => { if (requestVersion !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view this event.' : error.status === 404 ? 'This event could not be found.' : 'The event details could not be loaded.'); this.loading.set(false); },
    });
  }

  private loadLocationMeta(requestVersion: number, event: EventRecord): void {
    this.locationNavigationUrl.set(null);
    this.locationFreshness.set(null);
    this.service.locationNavigation(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.locationNavigationUrl.set(value.available ? value.url : null); } });
    const eligible = new Date(event.start_at).getTime() > Date.now()
      && !event.is_archived
      && !['CANCELLED', 'COMPLETED'].includes(event.status)
      && !event.is_customized_occurrence;
    if (eligible && hasSavedLocation(event)) {
      this.service.locationFreshness(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: value => { if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.locationFreshness.set(value); },
        error: () => { if (requestVersion === this.requestVersion) this.locationFreshness.set(null); },
      });
    }
  }

  selectTab(tab: DetailTab): void { this.activeTab.set(tab); void this.router.navigate([], { queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true }); if (tab === 'activity' && this.activityStale) this.loadActivity(); }
  backLink(): string[] { return this.returnContext ? ['/event-series', String(this.returnContext.seriesId)] : ['/events']; }
  backQueryParams(): Record<string, unknown> { return this.returnContext ? { tab: 'recurrence' } : {}; }
  backLabel(): string { return this.returnContext ? 'Back to occurrences' : 'Back to events'; }
  returnQueryParams(): Record<string, unknown> { return eventReturnQueryParams(this.returnContext); }
  arrangementReturnQueryParams(): Record<string, unknown> {
    return {
      event_id: this.id,
      return_context: 'event-sponsorships',
      return_event_id: this.id,
      ...(this.returnContext ? { return_event_parent_context: this.returnContext.kind, return_event_parent_series_id: this.returnContext.seriesId } : {}),
    };
  }
  private initialTabFromRoute(): DetailTab {
    const requested = this.route.snapshot.queryParamMap?.get('tab');
    return requested === 'participants' || requested === 'media' || requested === 'publication' || requested === 'agenda' || requested === 'speakers' || requested === 'sponsorships' || requested === 'activity' ? requested : 'overview';
  }
  mediaPreviewUrl(item: EventMedia): string | null {
    if (item.source_type === 'UPLOAD') return this.service.mediaPreviewUrl(this.id, item.id);
    if (item.external_provider === 'YOUTUBE') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.external_video_id)}?rel=0`;
    if (item.external_provider === 'VIMEO') return `https://player.vimeo.com/video/${encodeURIComponent(item.external_video_id)}`;
    return null;
  }
  eventDuration(start: string, end: string | null): string { return eventDuration(start, end); }
  locationLabel(item: EventRecord): string { return overviewLocationLabel(item); }
  locationName(item: EventRecord): string { return overviewLocationName(item); }
  locationAddressLines(item: EventRecord): string[] { return overviewAddressLines(item); }
  venueName(item: EventRecord): string { return overviewVenueName(item); }
  spaceName(item: EventRecord): string { return overviewSpaceName(item); }
  locationAddress(item: EventRecord): string { return overviewAddress(item); }
  arrivalInstructions(item: EventRecord): string { return overviewArrivalInstructions(item); }
  venueId(item: EventRecord): number | null { return overviewVenueId(item); }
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
      try { return await firstValueFrom(this.service.mediaPreviewData(this.id, item.id, controller.signal)); }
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
  openMediaComposer(purpose: EventMedia['purpose']): void {
    this.clearSelectedFile();
    this.composerPurpose.set(purpose);
    this.mediaForm.reset({ source_type: purpose === 'COVER' ? 'UPLOAD' : 'UPLOAD', purpose, media_kind: purpose === 'COVER' ? 'IMAGE' : purpose === 'RESOURCE' ? 'DOCUMENT' : 'IMAGE', title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', external_provider: 'YOUTUBE', external_video_id: '' });
    this.updateExternalVideoValidation();
  }
  closeMediaComposer(): void { if (!this.mediaSaving()) { this.composerPurpose.set(null); this.clearSelectedFile(); } }
  openMediaEditor(item: EventMedia): void { if (this.canManageMedia()) this.editingMedia.set(item); }
  previewMediaFromEditor(item: EventMedia): void { if (this.mediaBusyId()) return; this.editingMedia.set(null); this.openMediaPreview(item); }
  closeMediaEditor(): void { if (!this.mediaBusyId()) this.editingMedia.set(null); }
  openMediaPreview(item: EventMedia): void { if (!this.canRead()) return; this.cancelPdfRequests(); this.previewError.set(false); this.previewMedia.set(item); }
  closeMediaPreview(): void { this.cancelPdfRequests(); this.previewMedia.set(null); }
  private cancelPdfRequests(): void { for (const request of this.pdfRequests) request.abort(); this.pdfRequests.clear(); }
  private cancelMediaRequests(): void { for (const request of this.mediaRequests) request.abort(); this.mediaRequests.clear(); }
  moveMedia(item: EventMedia, direction: 'up' | 'down'): void {
    if (!this.canManageMedia() || this.mediaBusyId() !== null || item.purpose !== 'GALLERY') return;
    const ordered = this.media().filter(value => value.purpose === 'GALLERY').sort((a, b) => a.display_order - b.display_order || a.id - b.id);
    const index = ordered.findIndex(value => value.id === item.id); const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    const requestVersion = this.requestVersion;
    this.mediaBusyId.set(item.id);
    this.service.updateMedia(this.id, item.id, { expected_revision: item.revision, display_order: target }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (requestVersion !== this.requestVersion || !this.canManageMedia() || this.access.status() !== 'ready') { this.mediaBusyId.set(null); return; }
        this.applyGalleryOrder(ordered, index, target);
        this.markActivityStale();
        this.service.listMedia(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: media => {
            if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.media.set(media);
            this.mediaBusyId.set(null);
            this.toast.success('Gallery reordered', 'The new media order has been saved.');
          },
          error: () => {
            this.mediaBusyId.set(null);
            this.toast.error('Gallery updated', 'The order was saved, but the gallery could not be refreshed.');
          },
        });
      },
      error: () => { this.mediaBusyId.set(null); this.toast.error('Gallery order not saved', 'The media order could not be changed. Your existing order has been kept.'); },
    });
  }
  private applyGalleryOrder(current: EventMedia[], from: number, to: number): void {
    const reordered = [...current];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    const positions = new Map(reordered.map((item, index) => [item.id, index]));
    this.media.update(items => items.map(item => positions.has(item.id) ? { ...item, display_order: positions.get(item.id)! } : item));
  }
  downloadResource(item: EventMedia): void {
    if (!this.canRead() || this.access.status() !== 'ready' || item.purpose !== 'RESOURCE' || item.source_type !== 'UPLOAD' || this.mediaDownloadingId() !== null) return;
    const downloadVersion = ++this.mediaDownloadVersion;
    const controller = new AbortController();
    this.mediaRequests.add(controller);
    this.mediaDownloadingId.set(item.id);
    this.service.mediaPreviewData(this.id, item.id, controller.signal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        if (downloadVersion !== this.mediaDownloadVersion || !this.canRead() || this.access.status() !== 'ready') return;
        try { downloadProtectedMedia(data, item.original_filename || item.title || 'event-resource', item.mime_type); }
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
  mediaByPurpose(purpose: string): EventMedia[] { return this.media().filter(item => item.purpose === purpose); }
  loadMedia(): void {
    const version = this.requestVersion;
    this.mediaState.set('loading');
    this.service.listMedia(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: media => { if (version !== this.requestVersion || !this.canRead()) return; this.media.set(media); this.mediaDrafts.set(Object.fromEntries(media.map(item => [item.id, this.toDraft(item)]))); this.mediaState.set('success'); },
      error: (error: HttpErrorResponse) => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.mediaState.set('error'); this.mediaError.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view event media.' : 'Event media could not be loaded.'); },
    });
  }
  loadSchedules(): void {
    const version = this.requestVersion;
    this.scheduleState.set('loading'); this.scheduleError.set(null);
    this.service.listSchedules(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: schedules => { if (version !== this.requestVersion || !this.canRead()) return; this.schedules.set(schedules); this.scheduleState.set('success'); },
      error: (error: HttpErrorResponse) => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.scheduleState.set('error'); this.scheduleError.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view publication schedules.' : 'Publication schedules could not be loaded.'); },
    });
  }
  loadActivity(): void {
    if (!this.canRead() || this.activityInFlight) return;
    const version = this.requestVersion;
    const activityVersion = ++this.activityRequestVersion;
    this.activityInFlight = true;
    this.activityState.set('loading');
    this.service.listActivity(this.id, { page: this.activityPage(), page_size: this.activityPageSize(), q: this.activitySearch().trim() || undefined, category: this.activityCategory() || undefined }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        if (activityVersion !== this.activityRequestVersion) return;
        this.activityInFlight = false;
        if (version !== this.requestVersion || !this.canRead()) return;
        const page = Array.isArray(response) ? { count: response.length, next: null, previous: null, results: response } : response;
        this.activity.set(page.results); this.activityCount.set(page.count); this.activityNext.set(page.next); this.activityPrevious.set(page.previous); this.activityState.set('success'); this.activityStale = false;
      },
      error: () => { if (version === this.requestVersion && activityVersion === this.activityRequestVersion) { this.activityInFlight = false; this.activityState.set('error'); } },
    });
  }
  markActivityStale(): void { this.activityStale = true; this.activityRequestVersion++; this.activityInFlight = false; if (this.activeTab() === 'activity') this.loadActivity(); }
  updateActivitySearch(value: string): void { if (this.activitySearch() === value) return; this.activitySearch.set(value); this.resetActivityPageAndLoad(); }
  updateActivityCategory(value: string): void {
    const category = value as EventActivityCategory | '';
    if (category !== '' && !['EVENT_MANAGEMENT', 'REGISTRATION_SETTINGS', 'PARTICIPATION', 'TICKET_OPERATIONS', 'ADMINISTRATIVE_OVERRIDES'].includes(category)) return;
    if (this.activityCategory() === category) return;
    this.activityCategory.set(category); this.resetActivityPageAndLoad();
  }
  updateActivityPageSize(value: string): void { const size = Number(value) as 10 | 25 | 50; if (!this.activityPageSizes.includes(size)) return; this.activityPageSize.set(size); this.resetActivityPageAndLoad(); }
  nextActivityPage(): void { if (this.activityNext() && !this.activityInFlight) { this.activityPage.update(page => page + 1); this.loadActivity(); } }
  previousActivityPage(): void { if (this.activityPrevious() && !this.activityInFlight) { this.activityPage.update(page => Math.max(1, page - 1)); this.loadActivity(); } }
  activityTotalPages(): number { return Math.max(1, Math.ceil(this.activityCount() / this.activityPageSize())); }
  activityCategoryLabel(value: EventActivityCategory | ''): string { return ({ '': 'All activity', EVENT_MANAGEMENT: 'Event management', REGISTRATION_SETTINGS: 'Registration settings', PARTICIPATION: 'Participation', TICKET_OPERATIONS: 'Ticket operations', ADMINISTRATIVE_OVERRIDES: 'Administrative overrides' } as Record<string, string>)[value] ?? 'All activity'; }
  private resetActivityPageAndLoad(): void { this.activityPage.set(1); this.activityStale = true; this.activityRequestVersion++; this.activityInFlight = false; if (this.activeTab() === 'activity') this.loadActivity(); }
  activityErrorMessage(): string | null { return this.activityState() === 'error' ? 'Activity history could not be loaded.' : null; }
  eventActivityTimeline(): AuditTimelineEvent[] {
    return this.activity().map(entry => eventActivityTimeline(entry, 'event'));
  }
  eventActivityLabel(action: string): string {
    return eventActivityActionLabel(action);
  }

  requestAction(action: Exclude<ConfirmAction, 'removeMedia' | 'cancelSchedule' | null>): void {
    this.confirmAction.set(action); this.confirmReason.set(''); this.publicationError.set(null); this.confirmOpen.set(true);
  }
  requestReschedule(): void { if (this.canReschedule()) this.rescheduleOpen.set(true); }
  rescheduleSaved(event: EventRecord): void { this.rescheduleOpen.set(false); this.event.set(event); this.markActivityStale(); this.load(); }

  requestMediaRemoval(mediaId: number): void { this.confirmMediaId.set(mediaId); this.confirmAction.set('removeMedia'); this.confirmOpen.set(true); }
  requestScheduleCancellation(scheduleId: number): void { this.confirmScheduleId.set(scheduleId); this.confirmAction.set('cancelSchedule'); this.confirmOpen.set(true); }

  private canConfirmAction(action: Exclude<ConfirmAction, null>): boolean { if (action === 'removeMedia') return this.canManageMedia(); if (action === 'cancelSchedule') return this.canPublish(); if (action === 'delete') return this.canDelete(); if (action === 'publish' || action === 'unpublish') return this.canPublish(); if (action === 'cancel' || action === 'postpone') return this.canCancel(); if (action === 'reinstate') return this.canReinstate(); if (action === 'archive') return this.canArchive(); if (action === 'restore') return this.canRestore(); return false; }
  confirm(): void {
    const action = this.confirmAction();
    if (!action || this.confirmBusy() || !this.canConfirmAction(action)) { this.finishConfirmation(); return; }
    this.confirmBusy.set(true); this.operationError.set(null); this.publicationError.set(null);
    if (action === 'removeMedia') {
      const mediaId = this.confirmMediaId();
      if (!mediaId) return this.finishConfirmation();
      const media = this.media().find(item => item.id === mediaId);
      if (!media) return this.finishConfirmation();
      this.service.removeMedia(this.id, mediaId, media.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.finishConfirmation(); this.markActivityStale(); this.toast.success('Media removed', 'The item is no longer part of this event’s active media.'); this.load(); }, error: error => { this.toast.error('Media not removed', error?.status === 409 ? 'This media item changed elsewhere. Refresh it and try again.' : 'The media item could not be removed.'); this.confirmBusy.set(false); } });
      return;
    }
    if (action === 'cancelSchedule') {
      const scheduleId = this.confirmScheduleId();
      if (!scheduleId) return this.finishConfirmation();
      this.service.cancelSchedule(this.id, scheduleId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.finishConfirmation(); this.toast.success('Publication schedule cancelled'); this.load(); }, error: () => { this.toast.error('Publication schedule not cancelled', 'The publication schedule could not be cancelled.'); this.confirmBusy.set(false); } });
      return;
    }
    if (action === 'delete') {
      const consequence = this.event()?.agenda_deletion_consequences;
      this.service.delete(this.id, consequence ? { agenda_revision: consequence.revision, agenda_publication_status: consequence.publication_status, agenda_item_count: consequence.item_count } : undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.finishConfirmation(); this.toast.success('Draft deleted', 'The event draft was permanently removed.'); void this.router.navigateByUrl('/events'); }, error: error => { this.toast.error('Draft not deleted', error?.status === 409 ? 'The agenda changed. Refresh the event and review the deletion consequences again.' : 'The draft could not be deleted. The current lifecycle state may not allow this action.'); this.confirmBusy.set(false); if (error?.status === 409) this.load(); } });
      return;
    }
    this.service.transition(this.id, action, this.confirmReason().trim() || undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => { this.event.set(event); this.finishConfirmation(); this.toast.success(this.actionSuccessTitle(action)); this.load(); },
      error: error => {
        if (action === 'publish') {
          this.publicationError.set(this.publicationValidationMessage(error));
          this.confirmBusy.set(false);
          return;
        }
        this.toast.error('Event action failed', 'The lifecycle action could not be completed. Check the current event state and your permissions.'); this.confirmBusy.set(false);
      },
    });
  }

  cancelConfirmation(): void { if (!this.confirmBusy()) this.finishConfirmation(); }
  publicationWarning(): string | null { return this.confirmAction() === 'publish' ? this.publicationError() : null; }
  editEventFromPublicationWarning(): void { this.finishConfirmation(); void this.router.navigate(['/events', this.id, 'edit'], { queryParams: this.returnQueryParams() }); }

  submitSchedule(): void {
    if (!this.canPublish() || this.scheduleForm.invalid || this.saving()) { this.scheduleForm.markAllAsTouched(); return; }
    this.saving.set(true); this.scheduleError.set(null);
    const raw = this.scheduleForm.getRawValue();
    const executeAt = this.toIso(raw.execute_at);
    if (!executeAt) {
      this.saving.set(false);
      this.scheduleError.set('Enter a valid future date and time for the publication schedule.');
      return;
    }
    this.service.schedulePublication(this.id, raw.action, executeAt, this.idempotencyKey()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.scheduleForm.reset({ action: raw.action, execute_at: '' }); this.toast.success('Publication scheduled'); this.load(); },
      error: (error: HttpErrorResponse) => { this.saving.set(false); const message = error.status === 401 || error.status === 403 ? 'You do not have permission to schedule publication.' : 'The publication schedule could not be saved.'; this.scheduleError.set(null); this.toast.error('Publication schedule not saved', message); },
    });
  }

  mediaSourceChanged(source: 'UPLOAD' | 'EXTERNAL'): void {
    this.clearSelectedFile();
    this.mediaForm.controls.source_type.setValue(source);
    if (source === 'EXTERNAL') {
      this.mediaForm.controls.media_kind.setValue('VIDEO');
      if (!['YOUTUBE', 'VIMEO'].includes(this.mediaForm.controls.external_provider.value)) this.mediaForm.controls.external_provider.setValue('YOUTUBE');
    } else {
      this.mediaForm.controls.media_kind.setValue('IMAGE');
      this.mediaForm.controls.external_provider.setValue('');
      this.mediaForm.controls.external_video_id.setValue('');
    }
    this.mediaError.set(null);
    this.updateExternalVideoValidation();
  }
  mediaKindChanged(kind: EventMedia['media_kind']): void {
    this.clearSelectedFile();
    this.mediaForm.controls.media_kind.setValue(kind);
    this.mediaForm.controls.external_provider.setValue('');
    this.mediaForm.controls.external_video_id.setValue('');
    this.mediaError.set(null);
    this.updateExternalVideoValidation();
  }
  mediaProviderChanged(provider: 'YOUTUBE' | 'VIMEO'): void {
    this.mediaForm.controls.external_provider.setValue(provider);
    this.mediaForm.controls.external_video_id.setValue('');
    this.updateExternalVideoValidation();
  }
  normalizedExternalVideoId(): string | null { return normalizeExternalVideoReference(this.mediaForm.controls.external_provider.value as 'YOUTUBE' | 'VIMEO', this.mediaForm.controls.external_video_id.value); }
  private updateExternalVideoValidation(): void {
    const external = this.mediaForm.controls.source_type.value === 'EXTERNAL';
    const reference = this.mediaForm.controls.external_video_id;
    const provider = this.mediaForm.controls.external_provider;
    if (external) {
      reference.setValidators([Validators.required, control => normalizeExternalVideoReference(provider.value as 'YOUTUBE' | 'VIMEO', String(control.value ?? '')) ? null : { externalVideoReference: true }]);
      provider.setValidators([Validators.required, Validators.pattern(/^(YOUTUBE|VIMEO)$/)]);
    } else {
      reference.clearValidators();
      provider.clearValidators();
    }
    reference.updateValueAndValidity({ emitEvent: false });
    provider.updateValueAndValidity({ emitEvent: false });
  }
  mediaUploadAccept(): string { const kind = this.mediaForm.controls.media_kind.value; return kind === 'VIDEO' ? 'video/mp4' : kind === 'DOCUMENT' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'; }
  mediaUploadDescription(): string { const kind = this.mediaForm.controls.media_kind.value; return kind === 'VIDEO' ? 'MP4 video · Videos up to 100 MB' : kind === 'DOCUMENT' ? 'PDF document · Documents up to 100 MB' : 'JPEG, PNG or WebP · Images up to 10 MB'; }
  setSelectedFile(file: File | null): void {
    this.clearSelectedFile();
    this.selectedFile.set(file);
    if (file?.type.startsWith('image/') || file?.type.startsWith('video/')) this.selectedFilePreviewUrl.set(URL.createObjectURL(file));
  }
  clearSelectedFile(): void {
    const previewUrl = this.selectedFilePreviewUrl();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    this.selectedFilePreviewUrl.set(null);
    this.selectedFile.set(null);
  }
  fileSize(value: number | null | undefined): string { if (!value) return 'Size unavailable'; const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0; while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; } return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`; }
  mediaUploadLimit(): string { return 'Images up to 10 MB; videos and documents up to 100 MB.'; }
  mediaKindLabel(kind: EventMedia['media_kind']): string { return ({ IMAGE: 'Image', VIDEO: 'Video', DOCUMENT: 'Document' } as Record<EventMedia['media_kind'], string>)[kind]; }

  submitMedia(): void {
    if (!this.canManageMedia() || this.mediaSaving()) return;
    const raw = this.mediaForm.getRawValue();
    const sourceType = raw.purpose === 'COVER' ? 'UPLOAD' : raw.source_type;
    const mediaKind = raw.purpose === 'COVER' ? 'IMAGE' : sourceType === 'EXTERNAL' ? 'VIDEO' : raw.media_kind;
    const file = this.selectedFile();
    const externalVideoId = sourceType === 'EXTERNAL' ? this.normalizedExternalVideoId() : null;
    if (sourceType === 'UPLOAD' && !file) { this.mediaError.set('Choose a file to upload.'); return; }
    if (sourceType === 'EXTERNAL' && !externalVideoId) { this.mediaForm.controls.external_video_id.markAsTouched(); this.mediaForm.controls.external_video_id.updateValueAndValidity(); return; }
    if (sourceType === 'EXTERNAL' && !['YOUTUBE', 'VIMEO'].includes(raw.external_provider)) { this.mediaForm.controls.external_provider.markAsTouched(); return; }
    if (sourceType === 'UPLOAD' && raw.purpose === 'COVER' && mediaKind !== 'IMAGE') { this.mediaError.set('A cover must be an uploaded image.'); return; }
    this.mediaSaving.set(true); this.mediaError.set(null);
    this.service.addMedia(this.id, { ...(sourceType === 'UPLOAD' ? { file: file ?? undefined } : {}), purpose: raw.purpose, media_kind: mediaKind, title: raw.title, caption: raw.caption, ...(mediaKind === 'IMAGE' ? { alt_text: raw.alt_text } : {}), access_mode: raw.access_mode, ...(sourceType === 'EXTERNAL' ? { external_provider: raw.external_provider, external_video_id: externalVideoId! } : {}) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.mediaSaving.set(false); this.markActivityStale(); this.clearSelectedFile(); this.composerPurpose.set(null); this.mediaForm.reset({ source_type: 'UPLOAD', purpose: 'GALLERY', media_kind: 'IMAGE', title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', external_provider: 'YOUTUBE', external_video_id: '' }); this.toast.success('Media added'); this.load(); },
      error: () => { this.mediaSaving.set(false); this.mediaError.set('The media item could not be added. Check its type, size and metadata.'); },
    });
  }

  updateMedia(item: EventMedia): void {
    if (!this.canManageMedia() || this.mediaBusyId()) return;
    const draft = this.mediaDrafts()[item.id] ?? this.toDraft(item);
    this.mediaBusyId.set(item.id);
    this.service.updateMedia(this.id, item.id, { expected_revision: item.revision, ...draft }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.mediaBusyId.set(null); this.editingMedia.set(null); this.markActivityStale(); this.toast.success('Media updated'); this.load(); }, error: error => { this.mediaBusyId.set(null); this.mediaError.set(error?.status === 409 ? 'This media item changed elsewhere. Refresh it and try again.' : 'The media item could not be updated.'); } });
  }

  updateDraft(id: number, field: EventMediaDraftField, value: string): void { this.mediaDrafts.update(drafts => ({ ...drafts, [id]: { ...(drafts[id] ?? { title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', display_order: 0 }), [field]: field === 'access_mode' ? value as EventMedia['access_mode'] : value } })); }
  draft(id: number): EventMediaDraft { return this.mediaDrafts()[id] ?? { title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', display_order: 0 }; }

  statusLabel(status: EventStatus): string { return { SCHEDULED: 'Scheduled', POSTPONED: 'Postponed', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }[status]; }
  statusTone(status: EventStatus): StatusBadgeTone { return ({ SCHEDULED: 'info', POSTPONED: 'warning', COMPLETED: 'success', CANCELLED: 'error' } as Record<EventStatus, StatusBadgeTone>)[status]; }
  publicationLabel(status: EventRecord['publication_status']): string { return { UNPUBLISHED: 'Unpublished', SCHEDULED: 'Scheduled', PUBLISHED: 'Published' }[status]; }
  publicationTone(status: EventRecord['publication_status']): StatusBadgeTone { return status === 'PUBLISHED' ? 'success' : status === 'SCHEDULED' ? 'warning' : 'muted'; }
  visibilityLabel(visibility: EventRecord['visibility']): string { return visibility === 'MEMBERS_ONLY' ? 'Members only' : visibility === 'INVITATION_ONLY' ? 'Invitation only' : 'Public'; }
  publicationContext(event: EventRecord): string { return event.publication_status === 'PUBLISHED' ? 'This event is currently visible according to its visibility setting.' : event.publication_status === 'SCHEDULED' ? 'A publication action is scheduled; the current state remains unchanged until it runs.' : 'This event is not currently published.'; }
  confirmationContextItems(): readonly ConfirmationContextItem[] {
    const event = this.event();
    const action = this.confirmAction();
    if (!event || !['publish', 'unpublish'].includes(action ?? '')) return [];
    return [
      { label: 'Event', value: event.name },
      { label: 'Date and time', value: this.formatDate(event.start_at, event.timezone) },
      { label: 'Visibility', value: this.visibilityLabel(event.visibility) },
    ];
  }
  private formatDate(value: string | null | undefined, timezone: string | null | undefined): string { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', ...(timezone ? { timeZone: timezone } : {}) }).format(new Date(value)) : 'Date not specified'; }
  scheduleActionLabel(action: PublicationSchedule['action']): string { return action === 'PUBLISH' ? 'Publish' : 'Unpublish'; }
  scheduleStatusLabel(status: PublicationSchedule['status']): string { return status.charAt(0) + status.slice(1).toLowerCase(); }
  scheduleStatusTone(status: PublicationSchedule['status']): StatusBadgeTone { return status === 'COMPLETED' ? 'success' : status === 'FAILED' ? 'error' : status === 'CANCELLED' ? 'muted' : status === 'PROCESSING' ? 'info' : 'warning'; }
  actionTitle(): string {
    const action = this.confirmAction();
    if (action === 'publish' && this.publicationError()) return 'Event cannot be published';
    if (action === 'removeMedia') {
      const purpose = this.confirmedMedia()?.purpose;
      return purpose === 'COVER' ? 'Remove cover image?' : purpose === 'RESOURCE' ? 'Remove resource?' : 'Remove gallery media?';
    }
    return action === 'delete' ? 'Delete draft' : action === 'cancelSchedule' ? 'Cancel publication schedule' : action === 'publish' ? 'Publish event' : action === 'unpublish' ? 'Unpublish event' : action === 'cancel' ? 'Cancel event' : action === 'postpone' ? 'Postpone event' : action === 'reinstate' ? 'Reinstate event' : action === 'archive' ? 'Archive event' : 'Restore event';
  }
  actionConfirmLabel(): string { return this.confirmAction() === 'removeMedia' ? 'Remove media' : this.actionTitle(); }
  actionMessage(): string {
    const action = this.confirmAction();
    if (action === 'publish' && this.publicationError()) {
      return this.publicationError() === 'Add a location to this event before publishing.'
        ? 'Add a location to this event before publishing.'
        : 'Review the Event details and correct the publication requirements before trying again.';
    }
    if (action === 'removeMedia') {
      const item = this.confirmedMedia();
      const name = item ? this.mediaDisplayName(item) : 'this media item';
      const location = item?.purpose === 'COVER' ? 'as this event’s cover image' : item?.purpose === 'RESOURCE' ? 'from this event’s resources' : 'from this event’s gallery';
      return `Remove “${name}” ${location}? It will no longer be part of the event’s active media. This does not permanently delete the stored file.`;
    }
    if (action === 'delete') { const consequence = this.event()?.agenda_deletion_consequences; return consequence ? `This permanently deletes the eligible Event draft and its ${consequence.item_count} programme item${consequence.item_count === 1 ? '' : 's'}. This cannot be undone.` : 'This permanently deletes an eligible never-published draft. This cannot be undone.'; }
    return action === 'publish' ? 'Publishing records the event as published according to the configured visibility. Consumer-facing delivery is not part of this operation.' : action === 'unpublish' ? 'Unpublishing removes the event from its currently published state without deleting the event record.' : action === 'cancelSchedule' ? 'The pending publication action will not run. The event publication state will remain unchanged.' : action === 'cancel' ? 'Cancellation is recorded as part of the event lifecycle and requires a reason.' : action === 'postpone' ? 'This event will be marked as postponed. You can set a new date when it has been confirmed.' : action === 'reinstate' ? 'The Event will return to Scheduled without being published. Existing eligible participants must reconfirm before their tickets become valid again.' : action === 'archive' ? 'The event will leave the active workspace but remain available for historical review.' : action === 'restore' ? 'The event will return to the active workspace without changing its lifecycle or publication state.' : 'Confirm this Events action.';
  }
  private confirmedMedia(): EventMedia | null { const id = this.confirmMediaId(); return id === null ? null : this.media().find(item => item.id === id) ?? null; }
  private mediaDisplayName(item: EventMedia): string { return item.title.trim() || item.original_filename.trim() || (item.external_provider ? `${item.external_provider} video` : 'Untitled media'); }
  requireReason(): boolean { return ['cancel', 'postpone', 'reinstate'].includes(this.confirmAction() ?? ''); }
  confirmVariant(): 'primary' | 'destructive' | 'caution' { const action = this.confirmAction(); return action === 'delete' || action === 'cancel' || action === 'removeMedia' ? 'destructive' : action === 'archive' ? 'caution' : 'primary'; }

  private finishConfirmation(): void { this.confirmOpen.set(false); this.confirmBusy.set(false); this.confirmAction.set(null); this.confirmMediaId.set(null); this.confirmScheduleId.set(null); this.confirmReason.set(''); this.publicationError.set(null); }
  private publicationValidationMessage(error: unknown): string {
    const body = error instanceof HttpErrorResponse ? error.error : null;
    const locationMessages = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>)['location_source'] : null;
    const locationText = Array.isArray(locationMessages) ? locationMessages.filter(value => typeof value === 'string').join(' ') : typeof locationMessages === 'string' ? locationMessages : '';
    if (locationText.toLowerCase().includes('structured location')) return 'Add a location to this event before publishing.';
    const parsed = parseApiValidationError(error, 'Review the Event details and correct the highlighted publication requirements.');
    return parsed.message;
  }
  private actionSuccessTitle(action: Exclude<ConfirmAction, 'removeMedia' | 'cancelSchedule' | 'delete' | null>): string { return ({ publish: 'Event published', unpublish: 'Event unpublished', cancel: 'Event cancelled', postpone: 'Event postponed', reinstate: 'Event reinstated', archive: 'Event archived', restore: 'Event restored' } as Record<typeof action, string>)[action]; }
  private toDraft(item: EventMedia): EventMediaDraft { return { title: item.title, caption: item.caption, alt_text: item.alt_text, access_mode: item.access_mode, display_order: item.display_order }; }
  private isDeletableDraft(item: EventRecord | null): boolean { return !!item && item.deletion_eligible === true; }
  private idempotencyKey(): string { return globalThis.crypto?.randomUUID?.() ?? `crm-${this.id}-${Date.now()}`; }
  private toIso(value: string): string | null {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  ngOnDestroy(): void { this.cancelPdfRequests(); this.cancelMediaRequests(); this.pdfLoaders.clear(); this.clearSelectedFile(); }
}
