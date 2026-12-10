import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventMedia } from '../../core/events/events.types';
import { EventMediaSummaryComponent } from './event-media-summary.component';

describe('EventMediaSummaryComponent', () => {
  let fixture: ComponentFixture<EventMediaSummaryComponent>;
  const base: EventMedia = {
    id: 1, public_id: 'media-1', event: 5, series: null, purpose: 'GALLERY', media_kind: 'IMAGE', source_type: 'UPLOAD',
    external_provider: '', external_video_id: '', original_filename: 'long-original-filename.png', mime_type: 'image/png', file_size: 2048,
    title: 'Community image', caption: '', alt_text: '', display_order: 0, revision: 1, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaSummaryComponent] }).compileComponents();
    fixture = TestBed.createComponent(EventMediaSummaryComponent);
    fixture.componentRef.setInput('media', base);
    fixture.componentRef.setInput('previewUrl', '/api/events/5/media/1/preview/');
    fixture.detectChanges();
  });

  it('separates title, distinct original filename, type, size and shared access badge', () => {
    expect(fixture.nativeElement.querySelector('.media-summary__title').textContent).toContain('Community image');
    expect(fixture.nativeElement.querySelector('.media-summary__filename').textContent).toContain('long-original-filename.png');
    expect(fixture.nativeElement.querySelector('.media-summary__metadata').textContent).toContain('Image');
    expect(fixture.nativeElement.querySelector('.media-summary__metadata').textContent).toContain('2.0 KB');
    expect(fixture.nativeElement.querySelector('app-status-badge').textContent).toContain('Staff only');
  });

  it('uses filename and provider fallbacks without displaying duplicate or untitled labels', () => {
    fixture.componentRef.setInput('media', { ...base, title: '', source_type: 'UPLOAD' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.media-summary__title').textContent).toContain(base.original_filename);
    expect(fixture.nativeElement.querySelector('.media-summary__filename')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Untitled media');

    fixture.componentRef.setInput('media', { ...base, title: '', original_filename: '', source_type: 'EXTERNAL', media_kind: 'VIDEO', external_provider: 'VIMEO', file_size: null });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.media-summary__title').textContent).toContain('Vimeo video');
    expect(fixture.nativeElement.textContent).not.toContain('Untitled media');
  });

  it('uses video playback affordance without native controls or autoplay and avoids external thumbnail loading', () => {
    fixture.componentRef.setInput('media', { ...base, media_kind: 'VIDEO' });
    fixture.detectChanges();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video.controls).toBe(false);
    expect(video.autoplay).toBe(false);
    expect(fixture.nativeElement.querySelector('.play-indicator')).toBeTruthy();

    fixture.componentRef.setInput('media', { ...base, source_type: 'EXTERNAL', media_kind: 'VIDEO', external_provider: 'YOUTUBE', original_filename: '', title: '' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('video')).toBeNull();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('YouTube video');
  });

  it('uses a document icon and readable PDF label without mounting a PDF renderer', () => {
    fixture.componentRef.setInput('media', { ...base, media_kind: 'DOCUMENT', original_filename: 'minutes.pdf', mime_type: 'application/pdf' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.document-icon svg')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('PDF document');
    expect(fixture.nativeElement.querySelector('app-document-preview')).toBeNull();
  });

  it('keeps long metadata inside the summary and emits the existing preview action', () => {
    fixture.componentRef.setInput('media', { ...base, title: 'A'.repeat(300), original_filename: `${'B'.repeat(300)}.png` });
    fixture.detectChanges();
    const previews: number[] = [];
    fixture.componentInstance.previewRequested.subscribe(() => previews.push(1));
    (fixture.nativeElement.querySelector('.media-summary__preview') as HTMLButtonElement).click();
    expect(previews).toEqual([1]);
    expect(fixture.nativeElement.querySelector('.media-summary')).toBeTruthy();
  });
});
