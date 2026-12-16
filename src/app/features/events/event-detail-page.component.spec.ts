import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventActivity, EventActivityQuery, EventMedia, EventMediaUpdateRequest, EventRecord, PaginatedEventActivity } from '../../core/events/events.types';
import { ToastService } from '../../shared/ui/toast.service';
import { API_CONFIG } from '../../core/http/api-config';
import { EventDetailPageComponent } from './event-detail-page.component';

describe('EventDetailPageComponent', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
  let fixture: ComponentFixture<EventDetailPageComponent>;
  let events: {
    get: ReturnType<typeof vi.fn<EventsService['get']>>;
    listMedia: ReturnType<typeof vi.fn<EventsService['listMedia']>>;
    listSchedules: ReturnType<typeof vi.fn<EventsService['listSchedules']>>;
    listActivity: ReturnType<typeof vi.fn>;
    addMedia: ReturnType<typeof vi.fn<EventsService['addMedia']>>;
    updateMedia: ReturnType<typeof vi.fn<EventsService['updateMedia']>>;
    mediaPreviewData: ReturnType<typeof vi.fn<EventsService['mediaPreviewData']>>;
    locationNavigation: ReturnType<typeof vi.fn<EventsService['locationNavigation']>>;
    locationFreshness: ReturnType<typeof vi.fn<EventsService['locationFreshness']>>;
    transition: ReturnType<typeof vi.fn<EventsService['transition']>>;
  };
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let routeTab: string | null;

  const media = (id: number, purpose: EventMedia['purpose'] = 'GALLERY', displayOrder = 0): EventMedia => ({
    id, public_id: `media-${id}`, event: 5, series: null, purpose, media_kind: 'IMAGE', source_type: 'UPLOAD',
    external_provider: '', external_video_id: '', original_filename: `image-${id}.png`, mime_type: 'image/png', file_size: 1024,
    title: '', caption: '', alt_text: '', display_order: displayOrder, revision: 1, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  });

  beforeEach(async () => {
    routeTab = null;
    events = {
      get: vi.fn<EventsService['get']>(() => of({ id: 5 } as EventRecord)),
      listMedia: vi.fn<EventsService['listMedia']>(() => of([])),
      listSchedules: vi.fn<EventsService['listSchedules']>(() => of([])),
      listActivity: vi.fn((_: number, query?: EventActivityQuery) => query
        ? of({ count: 0, next: null, previous: null, results: [] } as PaginatedEventActivity)
        : of([] as EventActivity[])),
      addMedia: vi.fn<EventsService['addMedia']>((_id, request) => of({ ...media(50), id: 50, purpose: request.purpose as EventMedia['purpose'], source_type: request.external_provider ? 'EXTERNAL' : 'UPLOAD', media_kind: request.media_kind as EventMedia['media_kind'], title: request.title, caption: request.caption, alt_text: request.alt_text ?? '', access_mode: request.access_mode as EventMedia['access_mode'], external_provider: request.external_provider ?? '', external_video_id: request.external_video_id ?? '' })),
      updateMedia: vi.fn<EventsService['updateMedia']>((_id: number, mediaId: number, request: EventMediaUpdateRequest) => of({ ...media(mediaId), display_order: request.display_order ?? 0, revision: 2 })),
      mediaPreviewData: vi.fn<EventsService['mediaPreviewData']>(() => of(new ArrayBuffer(4))),
      locationNavigation: vi.fn<EventsService['locationNavigation']>(() => of({ available: false, url: null, source: 'none' })),
      locationFreshness: vi.fn<EventsService['locationFreshness']>(() => of({ record_id: 5, eligible: false, changed: false, general_changed: false, restricted_changed: null })),
      transition: vi.fn<EventsService['transition']>(() => of({ id: 5, status: 'PUBLISHED', publication_status: 'PUBLISHED' } as unknown as EventRecord)),
    };
    toast = { success: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [EventDetailPageComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: EventsService, useValue: events },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '5' }, queryParamMap: { get: () => routeTab } }, queryParamMap: NEVER } },
        { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventDetailPageComponent);
  });

  it('creates', () => expect(fixture.componentInstance).toBeTruthy());

  it('keeps optional location freshness failures from interrupting Event loading', () => {
    events.locationFreshness.mockReturnValue(throwError(() => new Error('freshness unavailable')));

    expect(() => (fixture.componentInstance as unknown as { loadLocationMeta: (version: number, event: EventRecord) => void }).loadLocationMeta(1, {
      start_at: '2099-01-01T10:00:00Z', is_archived: false, status: 'SCHEDULED',
    } as EventRecord)).not.toThrow();
  });

  it('does not request freshness for an Event that is ineligible by its authoritative state', () => {
    const page = fixture.componentInstance as unknown as { loadLocationMeta: (version: number, event: EventRecord) => void };

    page.loadLocationMeta(1, {
      start_at: '2020-01-01T10:00:00Z', is_archived: false, status: 'COMPLETED',
    } as EventRecord);

    expect(events.locationFreshness).not.toHaveBeenCalled();
  });

  it('does not request freshness for an eligible Event without a saved location', () => {
    const page = fixture.componentInstance as unknown as { loadLocationMeta: (version: number, event: EventRecord) => void };
    events.locationFreshness.mockClear();
    page.loadLocationMeta(1, {
      start_at: '2099-01-01T10:00:00Z', is_archived: false, status: 'SCHEDULED', location_source: null, venue: null,
    } as EventRecord);

    expect(events.locationFreshness).not.toHaveBeenCalled();
  });

  it('does not expose the action menu when no effective lifecycle or publication action is available', () => {
    const page = fixture.componentInstance;
    vi.spyOn(page, 'canPublish').mockReturnValue(false);
    vi.spyOn(page, 'canCancel').mockReturnValue(false);
    vi.spyOn(page, 'canArchive').mockReturnValue(false);
    vi.spyOn(page, 'canRestore').mockReturnValue(false);
    vi.spyOn(page, 'canDelete').mockReturnValue(false);

    expect(page.hasAvailableActions()).toBe(false);
  });

  it('exposes reinstatement only for an authorized future cancelled Event and requires a reason', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 29, name: 'Business Showcase', status: 'CANCELLED', is_archived: false, start_at: '2099-01-01T10:00:00Z' } as EventRecord);

    expect(page.canReinstate()).toBe(true);
    expect(page.hasAvailableActions()).toBe(true);
    page.confirmAction.set('reinstate');
    expect(page.requireReason()).toBe(true);
    expect(page.actionTitle()).toBe('Reinstate event');
    expect(page.actionMessage()).toContain('Existing eligible participants must reconfirm');
  });

  it('exposes completion for an ended Event without an end time', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, start_at: '2020-01-01T10:00:00Z', end_at: null } as EventRecord);

    expect(page.canComplete()).toBe(true);
    expect(page.hasAvailableActions()).toBe(true);
  });

  it('does not expose completion before an Event with no end time has started', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, start_at: '2099-01-01T10:00:00Z', end_at: null } as EventRecord);

    expect(page.canComplete()).toBe(false);
  });

  it('does not infer draft deletion eligibility without the authoritative API flag', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, publication_status: 'UNPUBLISHED', first_published_at: null } as EventRecord);

    expect(page.canDelete()).toBe(false);
  });

  it('opens the media workspace when directly navigated with the media tab query parameter', () => {
    routeTab = 'media';
    const directNavigation = TestBed.createComponent(EventDetailPageComponent);
    expect(directNavigation.componentInstance.activeTab()).toBe('media');
  });

  it('opens the sponsorship workspace from its tab query parameter', () => {
    routeTab = 'sponsorships';
    const directNavigation = TestBed.createComponent(EventDetailPageComponent);
    expect(directNavigation.componentInstance.activeTab()).toBe('sponsorships');
  });

  it('switches external video and upload state without carrying incompatible values into the request', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:selected-image');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const page = fixture.componentInstance;
    page.openMediaComposer('GALLERY');
    page.mediaForm.patchValue({ title: 'Community talk', caption: 'Useful context', access_mode: 'PUBLIC', alt_text: 'Image-only text' });
    page.setSelectedFile(new File(['image'], 'photo.png', { type: 'image/png' }));
    page.mediaSourceChanged('EXTERNAL');
    expect(page.mediaForm.controls.media_kind.value).toBe('VIDEO');
    expect(page.selectedFile()).toBeNull();
    page.mediaProviderChanged('YOUTUBE');
    page.mediaForm.controls.external_video_id.setValue('https://youtu.be/abc123XYZ_0');
    expect(page.normalizedExternalVideoId()).toBe('abc123XYZ_0');
    page.mediaSourceChanged('UPLOAD');
    expect(page.mediaForm.controls.title.value).toBe('Community talk');
    expect(page.mediaForm.controls.access_mode.value).toBe('PUBLIC');
    page.mediaSourceChanged('EXTERNAL');
    page.mediaProviderChanged('YOUTUBE');
    page.mediaForm.controls.external_video_id.setValue('https://youtu.be/abc123XYZ_0');
    page.submitMedia();
    expect(events.addMedia).toHaveBeenCalledWith(5, expect.objectContaining({
      purpose: 'GALLERY', media_kind: 'VIDEO', title: 'Community talk', caption: 'Useful context', access_mode: 'PUBLIC',
      external_provider: 'YOUTUBE', external_video_id: 'abc123XYZ_0',
    }));
    const request = events.addMedia.mock.calls[0][1];
    expect(request).not.toHaveProperty('file');
    expect(request).not.toHaveProperty('alt_text');

    expect(page.mediaForm.controls.title.value).toBe('');
  });

  it('does not submit unsupported external provider and reference combinations', () => {
    const page = fixture.componentInstance;
    page.openMediaComposer('GALLERY');
    page.mediaSourceChanged('EXTERNAL');
    page.mediaForm.controls.external_video_id.setValue('https://example.com/not-a-video');
    page.submitMedia();
    expect(events.addMedia).not.toHaveBeenCalled();
    expect(page.mediaForm.controls.external_video_id.touched).toBe(true);
  });

  it('downloads resource bytes through the authorized Event media access flow', () => {
    vi.useFakeTimers();
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:event-resource');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const page = fixture.componentInstance;
    const resource = { ...media(12, 'RESOURCE'), media_kind: 'DOCUMENT' as const, mime_type: 'application/pdf', original_filename: 'minutes.pdf' };

    page.downloadResource(resource);

    expect(events.mediaPreviewData).toHaveBeenCalledWith(5, 12, expect.any(AbortSignal));
    expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledTimes(1);
    expect(page.mediaDownloadingId()).toBeNull();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('presents publication state and schedule values with human-readable labels', () => {
    const page = fixture.componentInstance;
    expect(page.visibilityLabel('MEMBERS_ONLY')).toBe('Members only');
    expect(page.scheduleActionLabel('PUBLISH')).toBe('Publish');
    expect(page.scheduleStatusLabel('PENDING')).toBe('Pending');
    expect(page.scheduleStatusTone('FAILED')).toBe('error');
    expect(page.publicationContext({ publication_status: 'UNPUBLISHED' } as never)).toContain('not currently published');
  });

  it('uses action-specific copy and event context for publication confirmation', () => {
    const page = fixture.componentInstance;
    page.event.set({ name: 'Community Breakfast', start_at: '2030-01-15T09:30:00Z', timezone: 'Europe/London', visibility: 'MEMBERS_ONLY', publication_status: 'UNPUBLISHED' } as never);
    page.confirmAction.set('publish');
    expect(page.actionMessage()).toContain('configured visibility');
    expect(page.actionMessage()).not.toContain('lifecycle change');
    expect(page.confirmationContextItems()).toEqual([
      { label: 'Event', value: 'Community Breakfast' },
      { label: 'Date and time', value: expect.stringContaining('2030') },
      { label: 'Visibility', value: 'Members only' },
    ]);
  });

  it('keeps publication confirmation open and shows actionable location validation feedback', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, publication_status: 'UNPUBLISHED', tag_names: [] } as unknown as EventRecord);
    page.requestAction('publish');
    events.transition.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { location_source: ['A structured location is required before publication.'] },
    })));

    page.confirm();

    expect(page.confirmOpen()).toBe(true);
    expect(page.confirmBusy()).toBe(false);
    expect(page.actionTitle()).toBe('Event cannot be published');
    expect(page.actionMessage()).toBe('Add a location to this event before publishing.');
    expect(page.publicationWarning()).toBe('Add a location to this event before publishing.');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('renders the publication warning panel and keeps the edit action available', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, publication_status: 'UNPUBLISHED', tag_names: [] } as unknown as EventRecord);
    page.requestAction('publish');
    page.publicationError.set('Add a location to this event before publishing.');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.confirmation-warning')?.textContent).toContain('Event cannot be published');
    expect(fixture.nativeElement.querySelector('.confirmation-warning-action')?.textContent).toContain('Edit event');
  });

  it('preserves other array-form publication validation messages without using location-specific copy', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, publication_status: 'UNPUBLISHED' } as EventRecord);
    page.requestAction('publish');
    events.transition.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { visibility: ['Choose a valid publication visibility.'] },
    })));

    page.confirm();

    expect(page.publicationWarning()).toBe('Choose a valid publication visibility.');
    expect(page.actionMessage()).toBe('Review the Event details and correct the publication requirements before trying again.');
    expect(page.confirmOpen()).toBe(true);
  });

  it('prevents duplicate publication submissions while the first request is busy', () => {
    const page = fixture.componentInstance;
    page.event.set({ id: 5, status: 'SCHEDULED', is_archived: false, publication_status: 'UNPUBLISHED' } as EventRecord);
    page.requestAction('publish');
    events.transition.mockReturnValue(NEVER);

    page.confirm();
    page.confirm();

    expect(events.transition).toHaveBeenCalledTimes(1);
  });

  it('maps governed lifecycle actions to the shared confirmation variants', () => {
    const page = fixture.componentInstance;
    page.confirmAction.set('delete');
    expect(page.confirmVariant()).toBe('destructive');
    page.confirmAction.set('archive');
    expect(page.confirmVariant()).toBe('caution');
  });

  it('uses clear, item-specific removal confirmations for covers, gallery media and resources', () => {
    const page = fixture.componentInstance;
    const items = [
      { ...media(1, 'COVER'), title: 'Community cover' },
      { ...media(2, 'GALLERY'), title: '', original_filename: 'speaker.jpg' },
      { ...media(3, 'RESOURCE'), title: 'Meeting minutes' },
    ];
    page.media.set(items);
    page.confirmAction.set('removeMedia');
    for (const [item, title, phrase] of [
      [items[0], 'Remove cover image?', 'Community cover'],
      [items[1], 'Remove gallery media?', 'speaker.jpg'],
      [items[2], 'Remove resource?', 'Meeting minutes'],
    ] as const) {
      page.confirmMediaId.set(item.id);
      expect(page.actionTitle()).toBe(title);
      expect(page.actionMessage()).toContain(phrase);
      expect(page.actionMessage()).toContain('does not permanently delete');
      expect(page.actionMessage()).not.toContain('deactivated');
      expect(page.confirmVariant()).toBe('destructive');
      expect(page.actionConfirmLabel()).toBe('Remove media');
    }
  });

  it('maps Event audit actions and only renders safe projected field changes', () => {
    const page = fixture.componentInstance;
    page.activity.set([
      { id: 1, action: 'EVENT_PUBLISHED', occurred_at: '2030-01-15T09:30:00Z', actor_name: 'Ada Lovelace', changes: {} },
      { id: 2, action: 'EVENT_UPDATED', occurred_at: '2030-01-14T09:30:00Z', actor_name: 'Ada Lovelace', changes: { visibility: { from: 'PUBLIC', to: 'MEMBERS_ONLY' }, transition: 'publish', secret: { token: 'restricted' } } },
      { id: 3, action: 'EVENT_VENDOR_EXTENSION', occurred_at: '2030-01-13T09:30:00Z', actor_name: 'System', changes: {} },
    ]);
    const timeline = page.eventActivityTimeline();
    expect(timeline[0].title).toBe('Event published');
    expect(timeline[1].changes).toEqual([{ label: 'Visibility', from: 'Public', to: 'Members only' }]);
    expect(timeline[2].title).toBe('Event activity recorded');
    expect(timeline[2].changes).toEqual([]);
    expect(timeline[0].icon_path).toBe('M5 12 9 16 19 6');
    expect(page.eventActivityTimeline().find(event => event.event_type === 'EVENT_UPDATED')?.icon_path).toContain('m14 6');
  });

  it('loads Event history when its tab opens and maps media audit records through the shared timeline', () => {
    const page = fixture.componentInstance;
    expect(events.listActivity).not.toHaveBeenCalled();
    events.listActivity.mockReturnValue(of({ count: 1, next: null, previous: null, results: [{
      id: 77, action: 'EVENT_UPDATED', entity_type: 'EventMedia', operation: 'access_level_changed',
      occurred_at: '2030-01-01T09:00:00Z', actor_name: 'Ada Lovelace',
      media: { title: 'Minutes', filename: 'minutes.pdf', media_kind: 'DOCUMENT', purpose: 'RESOURCE', source_type: 'UPLOAD', external_provider: '', access_mode: 'PUBLIC', display_order: null },
      previous_media: null, changes: { access_mode: { from: 'STAFF_ONLY', to: 'PUBLIC' } },
    }]}));
    page.selectTab('activity');
    expect(events.listActivity).toHaveBeenCalledTimes(1);
    expect(events.listActivity).toHaveBeenCalledWith(5, { page: 1, page_size: 25, q: undefined, category: undefined });
    expect(page.eventActivityTimeline()[0].title).toBe('Resource access level changed');
    expect(page.eventActivityTimeline()[0].target).toBe('Minutes · Document');
    page.selectTab('activity');
    expect(events.listActivity).toHaveBeenCalledTimes(1);
  });

  it('loads structured activity through the paginated API and preserves projected participant details', () => {
    const page = fixture.componentInstance;
    events.listActivity.mockReturnValue(of({ count: 1, next: null, previous: null, results: [{
      id: 88, action: 'EVENT_REGISTRATION_OVERRIDE', category: 'ADMINISTRATIVE_OVERRIDES', operation_title: 'Administrative override',
      occurred_at: '2030-01-01T09:00:00Z', actor_name: 'Ada Lovelace', changes: {}, participant: { id: 12, name: 'Helen Example' },
      previous_values: { previous_lifecycle: 'PENDING_RECONFIRMATION' }, resulting_values: { new_lifecycle: 'CANCELLED' },
      overridden_restriction: 'CANCELLATION_DEADLINE', capacity_reservations_released: 1, override_justification: 'Approved correction',
    }] }));
    page.selectTab('activity');
    expect(page.activityCount()).toBe(1);
    expect(page.eventActivityTimeline()[0]).toMatchObject({ title: 'Cancellation deadline overridden', target: 'Helen Example', reason: 'Approved correction', status_before: 'PENDING_RECONFIRMATION', status_after: 'CANCELLED' });
    expect(page.eventActivityTimeline()[0].changes).toContainEqual({ label: 'Capacity reservations released', to: '1' });
  });

  it('resets activity pagination and sends backend search and category filters', () => {
    const page = fixture.componentInstance;
    page.selectTab('activity');
    events.listActivity.mockClear();
    page.updateActivitySearch('ticket');
    expect(page.activityPage()).toBe(1);
    expect(events.listActivity).toHaveBeenCalledWith(5, { page: 1, page_size: 25, q: 'ticket', category: undefined });
    page.updateActivityCategory('TICKET_OPERATIONS');
    expect(events.listActivity).toHaveBeenLastCalledWith(5, { page: 1, page_size: 25, q: 'ticket', category: 'TICKET_OPERATIONS' });
  });

  it('preserves the selected activity page size and uses the standard options', () => {
    const page = fixture.componentInstance;
    expect(page.activityPageSize()).toBe(25);
    expect(page.activityPageSizes).toEqual([10, 25, 50]);
    page.selectTab('activity');
    events.listActivity.mockClear();
    page.updateActivityPageSize('50');
    expect(page.activityPageSize()).toBe(50);
    expect(events.listActivity).toHaveBeenCalledWith(5, { page: 1, page_size: 50, q: undefined, category: undefined });
  });

  it('keeps the activity page indicator derived from the selected page size', () => {
    const page = fixture.componentInstance;
    page.activityCount.set(32);
    expect(page.activityPageSize()).toBe(25);
    expect(page.activityTotalPages()).toBe(2);
    page.updateActivityPageSize('50');
    expect(page.activityTotalPages()).toBe(1);
  });

  it('only exposes the timeline error message after an activity request fails', () => {
    const page = fixture.componentInstance;
    expect(page.activityErrorMessage()).toBeNull();
    page.activityState.set('error');
    expect(page.activityErrorMessage()).toBe('Activity history could not be loaded.');
  });

  it('keeps cover uploads constrained to uploaded images and exposes media metadata labels', () => {
    const page = fixture.componentInstance;
    page.openMediaComposer('COVER');
    expect(page.mediaForm.getRawValue()).toMatchObject({ source_type: 'UPLOAD', purpose: 'COVER', media_kind: 'IMAGE' });
    expect(page.mediaKindLabel('IMAGE')).toBe('Image');
    expect(page.fileSize(1024 * 2)).toBe('2.0 KB');
    expect(page.mediaUploadLimit()).toContain('Images up to 10 MB');
  });

  it('clears a selected media file without changing the protected media contract', () => {
    const page = fixture.componentInstance;
    const file = new File(['image'], 'cover.webp', { type: 'image/webp' });
    page.selectedFile.set(file);
    page.clearSelectedFile();
    expect(page.selectedFile()).toBeNull();
    expect(page.selectedFilePreviewUrl()).toBeNull();
  });

  it('keeps projected media actions associated with the independently scrolling form body', () => {
    const page = fixture.componentInstance;
    page.openMediaComposer('COVER');
    fixture.detectChanges();
    const submit = fixture.nativeElement.querySelector('[drawerFooter] button[type="submit"]') as HTMLButtonElement;
    expect(fixture.nativeElement.querySelector('#event-media-composer-form')).not.toBeNull();
    expect(submit.getAttribute('form')).toBe('event-media-composer-form');
  });

  it('uses source-specific media formats and clears incompatible selections', () => {
    const page = fixture.componentInstance;
    page.mediaForm.controls.media_kind.setValue('VIDEO');
    expect(page.mediaUploadAccept()).toBe('video/mp4');
    expect(page.mediaUploadDescription()).toContain('100 MB');
    page.selectedFile.set(new File(['video'], 'clip.mp4', { type: 'video/mp4' }));
    page.mediaSourceChanged('EXTERNAL');
    expect(page.selectedFile()).toBeNull();
    page.mediaForm.controls.media_kind.setValue('DOCUMENT');
    expect(page.mediaUploadAccept()).toBe('application/pdf');
  });

  it('immediately reorders the gallery and reconciles sibling positions from the refreshed collection', () => {
    const page = fixture.componentInstance;
    page.media.set([media(1), media(2), media(3), media(4, 'RESOURCE')]);
    events.listMedia.mockReturnValue(of([media(1, 'GALLERY', 0), media(3, 'GALLERY', 1), media(2, 'GALLERY', 2), media(4, 'RESOURCE', 0)]));
    page.moveMedia(media(3), 'up');
    expect(events.updateMedia).toHaveBeenCalledWith(5, 3, { expected_revision: 1, display_order: 1 });
    expect(events.listMedia).toHaveBeenCalledWith(5);
    expect(page.media().filter(item => item.purpose === 'GALLERY').map(item => item.id)).toEqual([1, 3, 2]);
    expect(page.media().filter(item => item.purpose === 'GALLERY').map(item => item.display_order)).toEqual([0, 1, 2]);
    expect(page.media().find(item => item.id === 4)?.display_order).toBe(0);
    expect(toast.success).toHaveBeenCalled();
  });

  it('uses the latest confirmed order for consecutive moves without a reload', () => {
    const page = fixture.componentInstance;
    const afterFirst = [media(1, 'GALLERY', 0), media(3, 'GALLERY', 1), media(2, 'GALLERY', 2)];
    const afterSecond = [media(3, 'GALLERY', 0), media(1, 'GALLERY', 1), media(2, 'GALLERY', 2)];
    page.media.set([media(1), media(2), media(3)]);
    events.listMedia.mockReturnValueOnce(of(afterFirst)).mockReturnValueOnce(of(afterSecond));

    page.moveMedia(media(3), 'up');
    page.moveMedia(page.media().find(item => item.id === 3)!, 'up');

    expect(events.updateMedia).toHaveBeenNthCalledWith(1, 5, 3, { expected_revision: 1, display_order: 1 });
    expect(events.updateMedia).toHaveBeenNthCalledWith(2, 5, 3, { expected_revision: 1, display_order: 0 });
    expect(page.media().map(item => item.id)).toEqual([3, 1, 2]);
  });

  it('does not request movement beyond either boundary or while another media operation is active', () => {
    const page = fixture.componentInstance;
    page.media.set([media(1), media(2), media(3)]);
    page.moveMedia(media(1), 'up');
    page.moveMedia(media(3), 'down');
    page.mediaBusyId.set(2);
    page.moveMedia(media(2), 'down');
    expect(events.updateMedia).not.toHaveBeenCalled();
  });

  it('keeps the confirmed order and shows an error toast when the reorder request fails', () => {
    const page = fixture.componentInstance;
    page.media.set([media(1), media(2), media(3)]);
    events.updateMedia.mockReturnValue(throwError(() => ({ status: 500 })));
    page.moveMedia(media(3), 'up');
    expect(page.media().map(item => item.id)).toEqual([1, 2, 3]);
    expect(toast.error).toHaveBeenCalled();
  });
});
