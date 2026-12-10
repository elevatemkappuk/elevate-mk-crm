import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { API_CONFIG } from '../../core/http/api-config';
import { EventMedia, EventRecord } from '../../core/events/events.types';
import { EventsService } from '../../core/events/events.service';
import { ToastService } from '../../shared/ui/toast.service';
import { MediaFilePickerComponent } from '../../shared/ui/media-file-picker.component';
import { EventWritePageComponent } from './event-write-page.component';

const eventRecord: EventRecord = {
  id: 5, public_id: 'event-public-id', name: 'Community meeting', short_description: '', description_html: '',
  series: null, start_at: '2030-01-15T09:00:00Z', end_at: null, timezone: 'Europe/London', location_name: '',
  format: 'IN_PERSON', visibility: 'PUBLIC', status: 'SCHEDULED', publication_status: 'PUBLISHED',
  first_published_at: '2030-01-01T12:00:00Z', is_archived: false, venue: null, category: null, tags: [], tag_names: [],
};

const coverMedia = (id = 12): EventMedia => ({
  id, public_id: `media-${id}`, event: 5, series: null, purpose: 'COVER', media_kind: 'IMAGE', source_type: 'UPLOAD',
  external_provider: '', external_video_id: '', original_filename: 'community-cover.webp', mime_type: 'image/webp',
  file_size: 2048, title: 'Community cover', caption: '', alt_text: 'People meeting', display_order: 0, revision: 1,
  access_mode: 'MEMBERS_ONLY', is_active: true, created_at: '', updated_at: '',
});

describe('EventWritePageComponent', () => {
  afterEach(() => vi.restoreAllMocks());
  let fixture: ComponentFixture<EventWritePageComponent>;
  let service: {
    get: ReturnType<typeof vi.fn>;
    listMedia: ReturnType<typeof vi.fn>;
    addMedia: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    listCategories: ReturnType<typeof vi.fn>;
    listTags: ReturnType<typeof vi.fn>;
    getCategory: ReturnType<typeof vi.fn>;
    getTag: ReturnType<typeof vi.fn>;
    listVenues: ReturnType<typeof vi.fn>;
    mediaPreviewUrl: ReturnType<typeof vi.fn>;
  };
  let router: { navigate: ReturnType<typeof vi.fn>; navigateByUrl: ReturnType<typeof vi.fn> };
  let access: { hasCapability: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> };
  let routeId: string | null;

  beforeEach(async () => {
    routeId = '5';
    service = {
      get: vi.fn(() => of(eventRecord)), listMedia: vi.fn(() => of([coverMedia()])),
      addMedia: vi.fn((_id: number, _request: unknown) => of(coverMedia(13))),
      update: vi.fn(() => of(eventRecord)), create: vi.fn(() => of(eventRecord)),
      listCategories: vi.fn(() => of([])), listTags: vi.fn(() => of([])), listVenues: vi.fn(() => of([])),
      getCategory: vi.fn(() => of(null)), getTag: vi.fn(() => of(null)),
      mediaPreviewUrl: vi.fn((id: number, mediaId: number) => `/api/v1/events/${id}/media/${mediaId}/preview/`),
    };
    router = { navigate: vi.fn(() => Promise.resolve(true)), navigateByUrl: vi.fn(() => Promise.resolve(true)) };
    access = { hasCapability: vi.fn(() => true), status: vi.fn(() => 'ready') };
    await TestBed.configureTestingModule({
      imports: [EventWritePageComponent],
      providers: [
        { provide: EventsService, useValue: service },
        { provide: StaffAccessService, useValue: access },
        { provide: ActivatedRoute, useValue: { snapshot: { get paramMap() { return convertToParamMap(routeId ? { id: routeId } : {}); }, queryParamMap: convertToParamMap({}) } } },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } },
        { provide: API_CONFIG, useValue: { apiBaseUrl: 'http://localhost:8000/api/v1' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
  });

  it('loads and renders the active cover using the protected preview URL without dirtying the form', () => {
    const page = fixture.componentInstance;
    const preview = fixture.nativeElement.querySelector('.editor-cover__preview') as HTMLButtonElement;
    expect(service.listMedia).toHaveBeenCalledWith(5);
    expect(page.persistedCover()).toMatchObject({ purpose: 'COVER', title: 'Community cover' });
    expect(fixture.nativeElement.textContent).toContain('Members only');
    expect(fixture.nativeElement.textContent).toContain('WebP image');
    expect(fixture.nativeElement.querySelector('.editor-cover__preview img').getAttribute('src')).toBe('/api/v1/events/5/media/12/preview/');
    expect(preview.getAttribute('aria-label')).toBe('Preview Community cover');
    expect(page.form.pristine).toBe(true);
    preview.click();
    fixture.detectChanges();
    expect(page.previewCover()?.id).toBe(12);
    expect(fixture.nativeElement.querySelector('app-media-preview-dialog')).toBeTruthy();
  });

  it('shows a read-authorized Media tab link when an edited event has no active cover', () => {
    service.listMedia.mockReturnValue(of([]));
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-media-file-picker')).toBeNull();
    const manageLink = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.trim() === 'Manage cover image');
    expect(manageLink).toBeTruthy();
    (manageLink as HTMLButtonElement).click();
    expect(router.navigate).toHaveBeenCalledWith(['/events', 5], { queryParams: { tab: 'media' } });
  });

  it('routes edit-mode cover management through unsaved changes confirmation and preserves values on Continue editing', () => {
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Unsaved event name');
    // Programmatic Reactive Forms updates do not emulate the dirty transition
    // performed by Angular's value accessor after real user input.
    page.form.controls.name.markAsDirty();
    const manage = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.trim() === 'Manage cover image') as HTMLButtonElement;
    manage.click();
    expect(page.discardOpen()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
    page.continueEditing();
    expect(page.form.controls.name.value).toBe('Unsaved event name');
    expect(page.form.dirty).toBe(true);
    expect(page.discardOpen()).toBe(false);
    manage.click();
    page.confirmDiscard();
    expect(router.navigate).toHaveBeenCalledWith(['/events', 5], { queryParams: { tab: 'media' } });
  });

  it('saves unrelated event details without uploading or replacing the cover', () => {
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Updated meeting');
    page.form.controls.name.markAsDirty();
    page.submit();
    expect(service.update).toHaveBeenCalledTimes(1);
    expect(service.addMedia).not.toHaveBeenCalled();
    expect(page.persistedCover()?.id).toBe(12);
  });

  it('keeps the Starts and Ends controls aligned while showing the cross-field error inline', () => {
    const page = fixture.componentInstance;
    page.form.controls.start_at.setValue('2030-01-15T12:00');
    page.form.controls.end_at.setValue('2030-01-15T11:00');
    fixture.detectChanges();

    const end = fixture.nativeElement.querySelector('#event-end') as HTMLInputElement;
    expect(end.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.querySelector('#event-end-error')?.textContent).toContain('end date and time must be later');
    expect(fixture.nativeElement.querySelector('#event-start')?.classList.contains('crm-control')).toBe(true);
  });

  it('does not duplicate the cross-field date error in the page header', () => {
    const page = fixture.componentInstance;
    page.form.controls.start_at.setValue('2030-01-15T12:00');
    page.form.controls.end_at.setValue('2030-01-15T11:00');
    page.submit();
    fixture.detectChanges();

    expect(page.error()).toBeNull();
    expect(fixture.nativeElement.querySelector('#event-end-error')?.textContent).toContain('end date and time must be later');
  });

  it('preserves historical inactive classifications by omitting unchanged assignments from edits', () => {
    const inactiveEvent = { ...eventRecord, category: 17, tags: [23] };
    service.get.mockReturnValueOnce(of(inactiveEvent));
    service.getCategory.mockReturnValueOnce(of({ id: 17, name: 'Legacy category', slug: 'legacy-category', description: '', is_active: false }));
    service.getTag.mockReturnValueOnce(of({ id: 23, name: 'Legacy tag', slug: 'legacy-tag', is_active: false }));
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();

    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Updated meeting');
    page.form.controls.name.markAsDirty();
    page.submit();

    expect(service.update).toHaveBeenCalledWith(5, expect.not.objectContaining({ category: expect.anything(), tags: expect.anything() }));
    expect(fixture.nativeElement.textContent).toContain('Legacy category');
    expect(fixture.nativeElement.textContent).toContain('Legacy tag');
  });

  it('omits unchanged location fields from category, tag and metadata edits across location variants', () => {
    const variants: Array<[string, Partial<EventRecord>]> = [
      ['reusable', {
        format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7, location_name: 'Main room',
        location_details: { directions: 'Use the east entrance.', restricted_arrival_instructions: 'Staff entrance.' },
      }],
      ['one-off', {
        format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null, location_name: 'Temporary hall',
        location_details: { address_line_1: '1 Market Street', country_code: 'GB', latitude: 51.5, longitude: -0.12 },
      }],
      ['online', {
        format: 'ONLINE', location_source: 'ONLINE', venue: null, venue_space: null, location_details: {},
        online_platform: 'Teams', online_join_url: 'https://example.test/join', online_access_instructions: 'Use the event link.',
      }],
      ['legacy', {
        format: 'IN_PERSON', location_source: 'LEGACY_UNSTRUCTURED', venue: null, venue_space: null, location_name: 'Historic hall',
        location_details: { display_name: 'Historic hall' },
      }],
    ];
    const locationKeys = ['location_name', 'format', 'location_source', 'location_details', 'venue', 'venue_space', 'online_platform', 'online_join_url', 'online_access_instructions'];

    for (const [label, location] of variants) {
      for (const operation of ['category', 'tag', 'metadata'] as const) {
        service.get.mockReturnValueOnce(of({ ...eventRecord, ...location, category: 2, tags: [3] }));
        service.listTags.mockReturnValueOnce(of([{ id: 31, name: 'Updated tag', slug: 'updated-tag', description: '', is_active: true }]));
        fixture.destroy();
        fixture = TestBed.createComponent(EventWritePageComponent);
        fixture.detectChanges();
        const page = fixture.componentInstance;
        if (operation === 'category') page.form.controls.category.setValue(9);
        if (operation === 'tag') page.form.controls.tags.setValue([31]);
        if (operation === 'metadata') page.form.controls.name.setValue(`${label} metadata update`);
        page.form.markAsDirty();
        service.update.mockClear();
        page.submit();

        const payload = service.update.mock.calls.at(-1)?.[1] as Record<string, unknown>;
        expect(payload).toBeDefined();
        for (const key of locationKeys) expect(payload).not.toHaveProperty(key);
        if (operation === 'category') expect(payload).toEqual(expect.objectContaining({ category: 9 }));
        if (operation === 'tag') expect(payload).toEqual(expect.objectContaining({ tags: [31] }));
        if (operation === 'metadata') expect(payload).toEqual(expect.objectContaining({ name: `${label} metadata update` }));
      }
    }
  });

  it('preserves reusable location details on unrelated edits by omitting an empty override payload', () => {
    const page = fixture.componentInstance;
    page.form.markAsPristine();

    page.applyLocationEditor({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });

    expect(page.form.dirty).toBe(true);
    page.submit();

    expect(service.update).toHaveBeenCalledWith(5, expect.objectContaining({
      format: 'IN_PERSON', location_name: 'Main room', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
    }));
    const payload = service.update.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(payload['location_source']).toBe('REUSABLE_VENUE');
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('creates a reusable location with only writable assignment fields', () => {
    routeId = null;
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Reusable location event');
    page.form.controls.start_at.setValue('2030-01-15T10:00');
    page.applyLocationEditor({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    page.submit();

    const payload = service.create.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7, location_name: 'Main room' }));
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('creates an online location without leaking physical or server-managed fields', () => {
    routeId = null;
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Online location event');
    page.form.controls.start_at.setValue('2030-01-15T10:00');
    page.applyLocationEditor({
      format: 'ONLINE', location_source: 'ONLINE', venue: null, venue_space: null,
      location_name: '', location_details: {}, online_platform: 'Teams', online_join_url: 'https://example.test/join', online_access_instructions: 'Use the event link.',
    });
    page.submit();

    const payload = service.create.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ format: 'ONLINE', location_source: 'ONLINE', location_details: {}, venue: null, venue_space: null, online_platform: 'Teams', online_join_url: 'https://example.test/join' }));
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('rehydrates a legacy location without resubmitting unchanged location state for metadata edits', () => {
    service.get.mockReturnValueOnce(of({
      ...eventRecord,
      location_name: 'Historic community hall',
      location_source: 'LEGACY_UNSTRUCTURED',
      venue_snapshot: { location_source: 'LEGACY_UNSTRUCTURED', display_name: 'Historic community hall' },
    }));
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(page.locationEditorValue()).toEqual(expect.objectContaining({ location_source: 'LEGACY_UNSTRUCTURED', location_name: 'Historic community hall' }));
    page.form.controls.name.setValue('Reopened legacy event');
    page.form.controls.name.markAsDirty();
    page.submit();

    const payload = service.update.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ name: 'Reopened legacy event' }));
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('rehydrates a one-off location with a privacy-safe projection without resubmitting unchanged location state', () => {
    access.hasCapability.mockImplementation((capability: string) => capability !== 'EVENTS_LOCATION_RESTRICTED_READ' && capability !== 'EVENTS_LOCATION_RESTRICTED_MANAGE');
    service.get.mockReturnValueOnce(of({
      ...eventRecord,
      location_name: 'Temporary hall',
      location_source: 'ONE_OFF_STRUCTURED',
      venue_snapshot: {
        location_source: 'ONE_OFF_STRUCTURED', display_name: 'Temporary hall', address_line_1: '1 Market Street',
        overrides: { restricted_arrival_instructions: 'Use the staff entrance.' },
      },
    }));
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(page.locationEditorValue()).toEqual(expect.objectContaining({ location_source: 'ONE_OFF_STRUCTURED', location_name: 'Temporary hall' }));
    expect(page.locationEditorValue().location_details).toEqual(expect.objectContaining({ address_line_1: '1 Market Street' }));
    expect(page.locationEditorValue().location_details).not.toHaveProperty('restricted_arrival_instructions');
    page.form.controls.name.setValue('Updated one-off event');
    page.form.controls.name.markAsDirty();
    page.submit();

    const payload = service.update.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ name: 'Updated one-off event' }));
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('rehydrates an online location without resubmitting unchanged join or location fields', () => {
    service.get.mockReturnValueOnce(of({
      ...eventRecord,
      format: 'ONLINE',
      location_source: 'ONLINE',
      online_platform: 'Teams',
      online_join_url: 'https://example.test/join',
      online_access_instructions: 'Use the event link.',
    }));
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(page.locationEditorValue()).toEqual(expect.objectContaining({ format: 'ONLINE', location_source: 'ONLINE', online_join_url: 'https://example.test/join' }));
    page.form.controls.name.setValue('Updated online event');
    page.form.controls.name.markAsDirty();
    page.submit();

    const payload = service.update.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ name: 'Updated online event' }));
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('online_join_url');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('keeps a persisted Venue option available when the directory response omits an archived association', () => {
    service.get.mockReturnValueOnce(of({
      ...eventRecord,
      venue: null,
      venue_snapshot: { venue: { id: 12, name: 'Historic Hall' }, address_line_1: '1 Market Street', town: 'Milton Keynes', postcode: 'MK1 1AA', country_code: 'GB' },
    }));
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.venues()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 12, name: 'Historic Hall' }),
    ]));
    expect(fixture.componentInstance.locationEditorValue().venue).toBe(12);
  });

  it('renders one submitted location editor so persisted Venue and Space state has one owner', () => {
    expect(fixture.nativeElement.querySelectorAll('app-event-location-editor').length).toBe(1);
    expect(fixture.componentInstance.locationEditorValue().venue).toBeNull();
    expect(fixture.componentInstance.locationEditorValue().venue_space).toBeNull();
  });

  it('does not offer a replacement picker or accept replacement state in edit mode', () => {
    const page = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('app-media-file-picker')).toBeNull();
    page.setCoverFile(new File(['replacement'], 'new-cover.png', { type: 'image/png' }));
    expect(page.createCoverFile()).toBeNull();
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('allows create mode to select, preview, change and remove a pending cover', () => {
    routeId = null;
    fixture = TestBed.createComponent(EventWritePageComponent);
    const page = fixture.componentInstance;
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    fixture.detectChanges();
    const picker = fixture.debugElement.query(By.directive(MediaFilePickerComponent)).componentInstance as MediaFilePickerComponent;
    picker.selected.emit(new File(['one'], 'first.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(page.createCoverFile()?.name).toBe('first.png');
    expect(fixture.nativeElement.querySelector('.selected-file-card img').getAttribute('src')).toBe('blob:first');
    const change = Array.from(fixture.nativeElement.querySelectorAll('.selected-file-card__actions button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.includes('Change image')) as HTMLButtonElement;
    change.click();
    picker.selected.emit(new File(['two'], 'second.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(page.createCoverFile()?.name).toBe('second.png');
    expect(fixture.nativeElement.querySelector('.selected-file-card img').getAttribute('src')).toBe('blob:second');
    expect(revoke).toHaveBeenCalledWith('blob:first');
    const remove = Array.from(fixture.nativeElement.querySelectorAll('.selected-file-card__actions button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.trim() === 'Remove') as HTMLButtonElement;
    remove.click();
    fixture.detectChanges();
    expect(page.createCoverFile()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-media-file-picker .media-upload-area')).toBeTruthy();
    expect(revoke).toHaveBeenCalledWith('blob:second');
    create.mockRestore(); revoke.mockRestore();
  });

  it('uploads the selected create-mode cover only after event creation and directs partial failures to Media', () => {
    routeId = null;
    fixture = TestBed.createComponent(EventWritePageComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.form.controls.name.setValue('New community event');
    page.form.controls.start_at.setValue('2030-01-15T10:00');
    const cover = new File(['cover'], 'cover.png', { type: 'image/png' });
    page.setCoverFile(cover);
    page.submit();
    expect(service.create).toHaveBeenCalledOnce();
    expect(service.addMedia).toHaveBeenCalledWith(5, expect.objectContaining({ purpose: 'COVER', media_kind: 'IMAGE', file: cover }));
    expect(page.createCoverFile()).toBeNull();

    service.addMedia.mockReturnValueOnce(throwError(() => new Error('upload failed')));
    page.createCoverFile.set(new File(['retry'], 'retry.png', { type: 'image/png' }));
    page.submit();
    expect(router.navigate).toHaveBeenCalledWith(['/events', 5], { queryParams: { tab: 'media' } });
    expect(page.coverError()).toContain('Event details were saved');
  });

  it('keeps the existing cover read-only when media management is unavailable', () => {
    access.hasCapability.mockImplementation((capability: string) => capability !== 'EVENTS_MEDIA_MANAGE');
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(page.canManageCover()).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('View media');
    expect(Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).some(button => button.textContent?.trim() === 'Manage cover image')).toBe(false);
    expect(page.persistedCover()?.id).toBe(12);
  });

  it('does not expose cover metadata or a Media link when media read is unavailable', () => {
    access.hasCapability.mockImplementation((capability: string) => capability !== 'EVENTS_READ');
    fixture.destroy();
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.persistedCover()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Cover image details are unavailable with your current permissions.');
    expect(fixture.nativeElement.textContent).not.toContain('Community cover');
    expect(Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).some(button => button.textContent?.includes('media'))).toBe(false);
  });

  it('uses lifecycle-neutral edit and publication copy', () => {
    expect(fixture.nativeElement.textContent).toContain('Update the event details and settings.');
    expect(fixture.nativeElement.textContent).toContain('Save event details here. Publication status and scheduling remain available');
    expect(fixture.nativeElement.textContent).not.toContain('Update the event draft before publication.');
  });

  it('creates a drawer draft with only the backend minimum fields and hides optional creation controls', () => {
    routeId = null;
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.componentRef.setInput('drawer', true);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('New community event');
    page.form.controls.start_at.setValue('2030-01-15T10:00');
    page.submit();
    expect(service.create).toHaveBeenCalledWith({ name: 'New community event', start_at: '2030-01-15T10:00', timezone: 'Europe/London' });
    expect(page.drawer()).toBe(true);
  });

  it('keeps full-page actions after both form columns and uses the standard primary button', () => {
    expect(fixture.nativeElement.querySelector('.crm-page-heading .crm-actions')).toBeNull();
    const actions = fixture.nativeElement.querySelector('.form-actions') as HTMLElement;
    expect(actions).toBeTruthy();
    expect(actions.classList.contains('form-actions')).toBe(true);
    expect(actions.querySelector('button.crm-button--neutral')?.textContent.trim()).toBe('Cancel');
    expect(actions.querySelector('button.crm-button--primary')?.textContent.trim()).toBe('Save changes');
    expect(actions.previousElementSibling?.tagName.toLowerCase()).toBe('aside');
  });
});
