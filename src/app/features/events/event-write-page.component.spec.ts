import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventMedia, EventRecord } from '../../core/events/events.types';
import { EventsService } from '../../core/events/events.service';
import { ToastService } from '../../shared/ui/toast.service';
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
  file_size: 2048, title: 'Community cover', caption: '', alt_text: 'People meeting', display_order: 0,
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
    listVenues: ReturnType<typeof vi.fn>;
    mediaPreviewUrl: ReturnType<typeof vi.fn>;
  };
  let router: { navigate: ReturnType<typeof vi.fn>; navigateByUrl: ReturnType<typeof vi.fn> };
  let access: { hasCapability: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = {
      get: vi.fn(() => of(eventRecord)), listMedia: vi.fn(() => of([coverMedia()])),
      addMedia: vi.fn((_id: number, _request: unknown) => of(coverMedia(13))),
      update: vi.fn(() => of(eventRecord)), create: vi.fn(() => of(eventRecord)),
      listCategories: vi.fn(() => of([])), listTags: vi.fn(() => of([])), listVenues: vi.fn(() => of([])),
      mediaPreviewUrl: vi.fn((id: number, mediaId: number) => `/api/v1/events/${id}/media/${mediaId}/preview/`),
    };
    router = { navigate: vi.fn(() => Promise.resolve(true)), navigateByUrl: vi.fn(() => Promise.resolve(true)) };
    access = { hasCapability: vi.fn(() => true), status: vi.fn(() => 'ready') };
    await TestBed.configureTestingModule({
      imports: [EventWritePageComponent],
      providers: [
        { provide: EventsService, useValue: service },
        { provide: StaffAccessService, useValue: access },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }) } } },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } },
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

  it('shows the shared dropzone when no active cover exists', () => {
    service.listMedia.mockReturnValue(of([]));
    fixture = TestBed.createComponent(EventWritePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-media-file-picker')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('input[type="file"].crm-control')).toBeNull();
  });

  it('marks a selected replacement as unsaved and cancel restores the persisted image without changing it', () => {
    const page = fixture.componentInstance;
    const urlConstructor = URL as typeof URL & { createObjectURL: (value: Blob) => string; revokeObjectURL: (value: string) => void };
    const create = vi.spyOn(urlConstructor, 'createObjectURL').mockReturnValue('blob:pending-cover');
    const revoke = vi.spyOn(urlConstructor, 'revokeObjectURL').mockImplementation(() => undefined);
    page.chooseReplacement();
    const replacement = new File(['replacement'], 'new-cover.png', { type: 'image/png' });
    page.setCoverFile(replacement);
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(page.selectedCoverPreviewUrl()).toBe('blob:pending-cover');
    page.setCoverFile(null);
    expect(page.selectedCover()).toBeNull();
    expect(page.persistedCover()?.id).toBe(12);
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(revoke).toHaveBeenCalledWith('blob:pending-cover');
    create.mockRestore(); revoke.mockRestore();
  });

  it('saves unrelated event details without uploading or replacing the cover', () => {
    const page = fixture.componentInstance;
    page.form.controls.name.setValue('Updated meeting');
    page.submit();
    expect(service.update).toHaveBeenCalledTimes(1);
    expect(service.addMedia).not.toHaveBeenCalled();
    expect(page.persistedCover()?.id).toBe(12);
  });

  it('uploads a pending replacement only after event details save and uses the cover replacement contract', () => {
    const page = fixture.componentInstance;
    page.chooseReplacement();
    page.selectedCover.set(new File(['replacement'], 'new-cover.png', { type: 'image/png' }));
    page.submit();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.addMedia).toHaveBeenCalledWith(5, expect.objectContaining({
      purpose: 'COVER', media_kind: 'IMAGE', file: page.selectedCover(), access_mode: 'MEMBERS_ONLY',
    }));
    expect(page.persistedCover()?.id).toBe(13);
    expect(page.selectedCover()).toBeNull();
  });

  it('retains the existing cover and pending replacement after failure, then allows a guarded retry', () => {
    const page = fixture.componentInstance;
    const add = service.addMedia;
    add.mockReturnValueOnce(throwError(() => new Error('upload failed'))).mockReturnValueOnce(of(coverMedia(14)));
    page.selectedCover.set(new File(['replacement'], 'new-cover.png', { type: 'image/png' }));
    page.submit();
    expect(page.persistedCover()?.id).toBe(12);
    expect(page.selectedCover()).not.toBeNull();
    expect(page.coverError()).toContain('cover image was not uploaded or replaced');
    expect(page.saving()).toBe(false);
    page.submit();
    expect(add).toHaveBeenCalledTimes(2);
    expect(page.persistedCover()?.id).toBe(14);
    expect(page.selectedCover()).toBeNull();
  });

  it('includes a pending replacement in discard protection and preserves read-only cover presentation', () => {
    const page = fixture.componentInstance;
    access.hasCapability.mockImplementation((capability: string) => capability !== 'EVENTS_MEDIA_MANAGE');
    expect(page.canManageCover()).toBe(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('read-only access');
    page.selectedCover.set(new File(['x'], 'candidate.png', { type: 'image/png' }));
    page.cancel();
    expect(page.discardOpen()).toBe(true);
    page.confirmDiscard();
    expect(page.persistedCover()?.id).toBe(12);
    expect(page.selectedCover()).toBeNull();
  });

  it('uses lifecycle-neutral edit and publication copy', () => {
    expect(fixture.nativeElement.textContent).toContain('Update the event details and settings.');
    expect(fixture.nativeElement.textContent).toContain('Save event details here. Publication status and scheduling remain available');
    expect(fixture.nativeElement.textContent).not.toContain('Update the event draft before publication.');
  });
});
