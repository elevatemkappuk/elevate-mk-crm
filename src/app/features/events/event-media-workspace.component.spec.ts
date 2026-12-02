import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMedia } from '../../core/events/events.types';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';

describe('EventMediaWorkspaceComponent', () => {
  let fixture: ComponentFixture<EventMediaWorkspaceComponent>;
  const image: EventMedia = {
    id: 1, public_id: 'media-1', event: 5, series: null, purpose: 'COVER', media_kind: 'IMAGE',
    source_type: 'UPLOAD', external_provider: '', external_video_id: '', original_filename: 'cover.png',
    mime_type: 'image/png', file_size: 1024, title: 'Cover image', caption: '', alt_text: 'Event cover',
    display_order: 0, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  };
  const galleryVideo: EventMedia = {
    ...image, id: 2, public_id: 'media-2', purpose: 'GALLERY', media_kind: 'VIDEO', source_type: 'EXTERNAL',
    external_provider: 'YOUTUBE', external_video_id: 'video-2', original_filename: '', title: '',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaWorkspaceComponent] }).compileComponents();
    fixture = TestBed.createComponent(EventMediaWorkspaceComponent);
    fixture.componentRef.setInput('media', [image]);
    fixture.componentRef.setInput('previewUrl', () => '/api/media/1/preview/');
    fixture.detectChanges();
  });

  it('renders uploaded cover media with a preview action', () => {
    expect(fixture.nativeElement.textContent).toContain('Cover image');
    expect(fixture.nativeElement.textContent).toContain('Preview');
  });

  it('keeps the workspace usable when a media preview URL is unavailable', () => {
    fixture.componentRef.setInput('previewUrl', () => null);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cover image');
  });

  it('renders gallery cards without stretching the workspace into a single action layout', () => {
    fixture.componentRef.setInput('media', [image, galleryVideo]);
    fixture.componentRef.setInput('previewUrl', (item: EventMedia) => item.purpose === 'GALLERY' ? 'https://example.test/video' : '/api/media/1/preview/');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-event-media-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('External video');
  });
});
