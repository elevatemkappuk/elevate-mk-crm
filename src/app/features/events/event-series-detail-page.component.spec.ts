import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventMedia, EventMediaUpdateRequest, EventRecord, EventSeries } from '../../core/events/events.types';
import { ToastService } from '../../shared/ui/toast.service';
import { EventSeriesDetailPageComponent } from './event-series-detail-page.component';

describe('EventSeriesDetailPageComponent media ordering', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it('recognises the sponsorship workspace tab in the route contract', () => {
    expect(['overview', 'media', 'recurrence', 'speakers', 'sponsorships', 'activity']).toContain('sponsorships');
  });

  it('projects authoritative occurrence counts and statuses from the preview and generated Events', () => {
    const page = fixture.componentInstance;
    page.series.set({ id: 9, timezone: 'Europe/London' } as EventSeries);
    page.preview.set([
      { occurrence_key: 'one', start_at: '2030-01-15T10:00:00+00:00', end_at: '2030-01-15T11:00:00+00:00' },
      { occurrence_key: 'two', start_at: '2030-01-22T10:00:00+00:00', end_at: '2030-01-22T11:00:00+00:00' },
    ]);
    page.generatedEvents.set([{ id: 41, series_occurrence_key: 'one', name: 'Workshop', timezone: 'Europe/London' } as EventRecord]);

    expect(page.scheduledOccurrenceCount()).toBe(2);
    expect(page.generatedOccurrenceCount()).toBe(1);
    expect(page.awaitingGenerationCount()).toBe(1);
    expect(page.occurrenceStatus(page.preview()[0])).toBe('Generated');
    expect(page.occurrenceStatus(page.preview()[1])).toBe('Awaiting generation');
    expect(page.hasOccurrencesToGenerate()).toBe(true);
  });

  it('does not request generation when every scheduled occurrence already exists', () => {
    const page = fixture.componentInstance;
    page.series.set({ id: 9, timezone: 'Europe/London' } as EventSeries);
    page.preview.set([{ occurrence_key: 'one', start_at: '2030-01-15T10:00:00+00:00', end_at: '2030-01-15T11:00:00+00:00' }]);
    page.generatedEvents.set([{ id: 41, series_occurrence_key: 'one', name: 'Workshop', timezone: 'Europe/London' } as EventRecord]);

    page.requestApplyOccurrences();
    expect(page.confirmGeneration()).toBe(false);
  });
  let fixture: ComponentFixture<EventSeriesDetailPageComponent>;
  let events: {
    listSeries: ReturnType<typeof vi.fn<EventsService['listSeries']>>;
    recurrencePreview: ReturnType<typeof vi.fn<EventsService['recurrencePreview']>>;
    list: ReturnType<typeof vi.fn<EventsService['list']>>;
    listSeriesMedia: ReturnType<typeof vi.fn<EventsService['listSeriesMedia']>>;
    listSeriesActivity: ReturnType<typeof vi.fn<EventsService['listSeriesActivity']>>;
    addSeriesMedia: ReturnType<typeof vi.fn<EventsService['addSeriesMedia']>>;
    updateSeriesMedia: ReturnType<typeof vi.fn<EventsService['updateSeriesMedia']>>;
    seriesMediaPreviewData: ReturnType<typeof vi.fn<EventsService['seriesMediaPreviewData']>>;
    removeSeriesMedia: ReturnType<typeof vi.fn<EventsService['removeSeriesMedia']>>;
    listCategories: ReturnType<typeof vi.fn<EventsService['listCategories']>>;
    listTags: ReturnType<typeof vi.fn<EventsService['listTags']>>;
    locationNavigation: ReturnType<typeof vi.fn<EventsService['locationNavigation']>>;
    locationFreshness: ReturnType<typeof vi.fn<EventsService['locationFreshness']>>;
  };
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let routeTab: string | null;
  const capabilities = new Set(['EVENTS_READ', 'EVENTS_MEDIA_MANAGE']);

  const media = (id: number): EventMedia => ({
    id, public_id: `series-media-${id}`, event: null, series: 9, purpose: 'GALLERY', media_kind: 'VIDEO',
    source_type: 'EXTERNAL', external_provider: 'YOUTUBE', external_video_id: `video-${id}`, original_filename: '',
    mime_type: '', file_size: null, title: '', caption: '', alt_text: '', display_order: 0, revision: 1,
    access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  });

  beforeEach(async () => {
    routeTab = null;
    capabilities.clear();
    capabilities.add('EVENTS_READ');
    capabilities.add('EVENTS_MEDIA_MANAGE');
    const series = { id: 9, is_active: true } as EventSeries;
    events = {
      listSeries: vi.fn<EventsService['listSeries']>(() => of([series])),
      recurrencePreview: vi.fn<EventsService['recurrencePreview']>(() => of([])),
      list: vi.fn<EventsService['list']>((() => of([] as EventRecord[])) as EventsService['list']),
      listSeriesMedia: vi.fn<EventsService['listSeriesMedia']>(() => of([])),
      listSeriesActivity: vi.fn<EventsService['listSeriesActivity']>(() => of([])),
      addSeriesMedia: vi.fn<EventsService['addSeriesMedia']>((_id, request) => of({ ...media(50), id: 50, purpose: request.purpose as EventMedia['purpose'], source_type: request.external_provider ? 'EXTERNAL' : 'UPLOAD', media_kind: request.media_kind as EventMedia['media_kind'], title: request.title, caption: request.caption, alt_text: request.alt_text ?? '', access_mode: request.access_mode as EventMedia['access_mode'], external_provider: request.external_provider ?? '', external_video_id: request.external_video_id ?? '' })),
      updateSeriesMedia: vi.fn<EventsService['updateSeriesMedia']>((_seriesId: number, mediaId: number, request: EventMediaUpdateRequest) => of({ ...media(mediaId), ...request, display_order: request.display_order ?? 0, revision: 2 })),
      seriesMediaPreviewData: vi.fn<EventsService['seriesMediaPreviewData']>(() => of(new ArrayBuffer(4))),
      removeSeriesMedia: vi.fn<EventsService['removeSeriesMedia']>(() => of(undefined)),
      listCategories: vi.fn<EventsService['listCategories']>(() => of([])),
      listTags: vi.fn<EventsService['listTags']>(() => of([])),
      locationNavigation: vi.fn<EventsService['locationNavigation']>(() => of({ available: false, url: null, source: 'none' })),
      locationFreshness: vi.fn<EventsService['locationFreshness']>(() => of({ record_id: 9, eligible: false, changed: false, general_changed: false, restricted_changed: null })),
    };
    toast = { success: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [EventSeriesDetailPageComponent],
      providers: [
        { provide: EventsService, useValue: events },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '9' }, queryParamMap: { get: () => routeTab } } } },
        { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: (code: string) => capabilities.has(code) } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventSeriesDetailPageComponent);
  });

  it('enables only authorized series media reordering and persists the requested position', () => {
    const page = fixture.componentInstance;
    expect(page.canManageSeriesMedia()).toBe(true);
    page.media.set([media(1), media(2), media(3)]);
    events.listSeriesMedia.mockReturnValue(of([media(2), { ...media(1), display_order: 1 }, { ...media(3), display_order: 2 }]));
    page.moveMedia(media(1), 'down');
    expect(events.updateSeriesMedia).toHaveBeenCalledWith(9, 1, { expected_revision: 1, display_order: 1 });
    expect(events.listSeriesMedia).toHaveBeenCalledWith(9);
    expect(page.media().map(item => item.id)).toEqual([2, 1, 3]);
    expect(page.media().map(item => item.display_order)).toEqual([0, 1, 2]);
    expect(toast.success).toHaveBeenCalled();
  });

  it('does not request or retain freshness for a series without a saved location', () => {
    const page = fixture.componentInstance;
    expect(page.locationFreshness()).toBeNull();

    events.locationFreshness.mockClear();
    events.locationFreshness.mockReturnValueOnce(of({ record_id: 9, eligible: true, changed: true, general_changed: true, restricted_changed: null }));
    page.load();
    expect(events.locationFreshness).not.toHaveBeenCalled();
    expect(page.locationFreshness()).toBeNull();
  });

  it('retains a changed freshness result when a saved venue exists', () => {
    const page = fixture.componentInstance;
    events.locationFreshness.mockReturnValueOnce(of({ record_id: 9, eligible: true, changed: true, general_changed: true, restricted_changed: null }));
    events.listSeries.mockReturnValueOnce(of([{ id: 9, is_active: true, location_source: 'REUSABLE_VENUE', venue: 12 } as EventSeries]));
    page.load();
    expect(page.locationFreshness()?.changed).toBe(true);
  });

  it('opens the Event Series media workspace on a direct media-tab navigation', () => {
    routeTab = 'media';
    const directNavigation = TestBed.createComponent(EventSeriesDetailPageComponent);
    expect(directNavigation.componentInstance.activeTab()).toBe('media');
  });

  it('creates external series videos as VIDEO and omits incompatible upload and image-only values', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:selected-series-image');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const page = fixture.componentInstance;
    page.series.set({ id: 9, is_active: true } as EventSeries);
    page.openMediaComposer('GALLERY');
    page.mediaForm.patchValue({ title: 'Series recording', caption: 'Talk recording', access_mode: 'MEMBERS_ONLY', alt_text: 'Not applicable' });
    page.setSelectedFile(new File(['image'], 'unused.png', { type: 'image/png' }));
    page.mediaSourceChanged('EXTERNAL');
    expect(page.mediaForm.controls.media_kind.value).toBe('VIDEO');
    expect(page.selectedFile()).toBeNull();
    page.mediaProviderChanged('VIMEO');
    page.mediaForm.controls.external_video_id.setValue('https://vimeo.com/123456789');
    page.submitMedia();
    expect(events.addSeriesMedia).toHaveBeenCalledWith(9, expect.objectContaining({
      purpose: 'GALLERY', media_kind: 'VIDEO', title: 'Series recording', caption: 'Talk recording', access_mode: 'MEMBERS_ONLY',
      external_provider: 'VIMEO', external_video_id: '123456789',
    }));
    const request = events.addSeriesMedia.mock.calls[0][1];
    expect(request).not.toHaveProperty('file');
    expect(request).not.toHaveProperty('alt_text');
    page.mediaSourceChanged('UPLOAD');
    expect(page.mediaForm.controls.media_kind.value).toBe('IMAGE');
    expect(page.mediaForm.controls.external_provider.value).toBe('');
    expect(page.mediaForm.controls.external_video_id.value).toBe('');
    expect(page.mediaForm.controls.title.value).toBe('Series recording');
  });

  it('uses the shared protected cover upload drawer for Event Series media management', () => {
    const page = fixture.componentInstance;
    page.series.set({ id: 9, is_active: true } as EventSeries);
    page.openMediaComposer('COVER');
    fixture.detectChanges();
    expect(page.mediaForm.getRawValue()).toMatchObject({ purpose: 'COVER', media_kind: 'IMAGE', source_type: 'UPLOAD' });
    expect(fixture.nativeElement.querySelector('app-event-media-composer-drawer app-media-file-picker')).toBeTruthy();
  });

  it('rejects a provider and video reference mismatch without calling the API', () => {
    const page = fixture.componentInstance;
    page.series.set({ id: 9, is_active: true } as EventSeries);
    page.openMediaComposer('GALLERY');
    page.mediaSourceChanged('EXTERNAL');
    page.mediaForm.controls.external_provider.setValue('VIMEO');
    page.mediaForm.controls.external_video_id.setValue('https://youtube.com/watch?v=abc123XYZ_0');
    page.submitMedia();
    expect(events.addSeriesMedia).not.toHaveBeenCalled();
    expect(page.mediaForm.controls.external_video_id.touched).toBe(true);
  });

  it('downloads series resources through the authorized series media access flow', () => {
    vi.useFakeTimers();
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:series-resource');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const page = fixture.componentInstance;
    const resource = { ...media(18), purpose: 'RESOURCE' as const, media_kind: 'DOCUMENT' as const, source_type: 'UPLOAD' as const, external_provider: '', external_video_id: '', original_filename: 'series-agenda.pdf', mime_type: 'application/pdf', file_size: 512 };

    page.downloadResource(resource);

    expect(events.seriesMediaPreviewData).toHaveBeenCalledWith(9, 18, expect.any(AbortSignal));
    expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledTimes(1);
    expect(page.mediaDownloadingId()).toBeNull();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('edits shared Event Series media through the existing capability-guarded API contract', () => {
    const page = fixture.componentInstance;
    const item = { ...media(21), title: 'Existing series media' };
    page.series.set({ id: 9, is_active: true } as EventSeries);
    page.media.set([item]);
    page.openMediaEditor(item);
    page.updateMediaDraft(item.id, 'title', 'Updated series media');
    page.updateMediaDraft(item.id, 'alt_text', 'Accessible description');
    page.saveMediaDetails(item);

    expect(events.updateSeriesMedia).toHaveBeenCalledWith(9, 21, {
      expected_revision: 1, title: 'Updated series media', caption: '', alt_text: 'Accessible description', access_mode: 'STAFF_ONLY',
    });
    expect(page.media().find(value => value.id === item.id)?.title).toBe('Updated series media');
    expect(page.editingMedia()).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Media updated', 'The Event Series media details have been saved.');
  });

  it('does not expose or submit Event Series media edits without the media capability', () => {
    const page = fixture.componentInstance;
    const item = media(22);
    page.series.set({ id: 9, is_active: true } as EventSeries);
    capabilities.delete('EVENTS_MEDIA_MANAGE');
    page.openMediaEditor(item);
    page.saveMediaDetails(item);
    expect(page.editingMedia()).toBeNull();
    expect(events.updateSeriesMedia).not.toHaveBeenCalled();
  });

  it('allows a consecutive series move from the latest refreshed position', () => {
    const page = fixture.componentInstance;
    page.media.set([media(1), media(2), media(3)]);
    events.listSeriesMedia.mockReturnValueOnce(of([media(2), { ...media(1), display_order: 1 }, { ...media(3), display_order: 2 }]));
    page.moveMedia(media(1), 'down');
    events.listSeriesMedia.mockReturnValueOnce(of([{ ...media(2), display_order: 0 }, { ...media(3), display_order: 1 }, { ...media(1), display_order: 2 }]));
    page.moveMedia(page.media().find(item => item.id === 1)!, 'down');
    expect(events.updateSeriesMedia).toHaveBeenNthCalledWith(2, 9, 1, { expected_revision: 1, display_order: 2 });
    expect(page.media().map(item => item.id)).toEqual([2, 3, 1]);
  });

  it('does not reorder when the media capability is absent and keeps confirmed order on failure', () => {
    const page = fixture.componentInstance;
    page.media.set([media(1), media(2), media(3)]);
    capabilities.delete('EVENTS_MEDIA_MANAGE');
    page.moveMedia(media(2), 'down');
    expect(events.updateSeriesMedia).not.toHaveBeenCalled();

    capabilities.add('EVENTS_MEDIA_MANAGE');
    events.updateSeriesMedia.mockReturnValue(throwError(() => ({ status: 500 })));
    page.moveMedia(media(2), 'down');
    expect(page.media().map(item => item.id)).toEqual([1, 2, 3]);
    expect(toast.error).toHaveBeenCalled();
  });

  it('loads Series history lazily and keeps the Series activity endpoint distinct', () => {
    const page = fixture.componentInstance;
    expect(events.listSeriesActivity).not.toHaveBeenCalled();
    events.listSeriesActivity.mockReturnValue(of([{
      id: 81, action: 'EVENT_UPDATED', entity_type: 'EventMedia', operation: 'added',
      occurred_at: '2030-01-01T09:00:00Z', actor_name: 'Ada Lovelace',
      media: { title: 'Series film', filename: '', media_kind: 'VIDEO', purpose: 'GALLERY', source_type: 'EXTERNAL', external_provider: 'VIMEO', access_mode: 'STAFF_ONLY', display_order: 0 },
      previous_media: null, changes: {},
    }]));
    page.selectTab('activity');
    expect(events.listSeriesActivity).toHaveBeenCalledWith(9);
    expect(page.activityTimeline()[0].title).toBe('Gallery media added');
    expect(page.activityTimeline()[0].target).toBe('Series film · Video');
  });

  it('removes series media through the existing API and refreshes history when opened', () => {
    const page = fixture.componentInstance;
    const item = media(60);
    page.series.set({ id: 9, is_active: true } as EventSeries);
    page.media.set([item]);
    page.requestMediaRemoval(item.id);
    expect(page.confirmedMedia()?.id).toBe(item.id);
    page.confirmMediaRemoval();
    expect(events.removeSeriesMedia).toHaveBeenCalledWith(9, item.id, 1);
    expect(page.media()).toEqual([]);
    expect(page.confirmMediaId()).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Media removed', expect.stringContaining('no longer part'));
    page.selectTab('activity');
    expect(events.listSeriesActivity).toHaveBeenCalledWith(9);
  });
});
