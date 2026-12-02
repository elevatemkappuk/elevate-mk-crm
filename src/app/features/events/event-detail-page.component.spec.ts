import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EventDetailPageComponent } from './event-detail-page.component';

describe('EventDetailPageComponent', () => {
  let fixture: ComponentFixture<EventDetailPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventDetailPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(EventDetailPageComponent);
  });

  it('creates', () => expect(fixture.componentInstance).toBeTruthy());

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

  it('maps governed lifecycle actions to the shared confirmation variants', () => {
    const page = fixture.componentInstance;
    page.confirmAction.set('delete');
    expect(page.confirmVariant()).toBe('destructive');
    page.confirmAction.set('archive');
    expect(page.confirmVariant()).toBe('caution');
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
});
