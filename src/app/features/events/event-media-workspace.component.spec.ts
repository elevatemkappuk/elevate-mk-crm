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

  it('renders a clickable cover preview, filename metadata, and the shared access badge', () => {
    expect(fixture.nativeElement.textContent).toContain('Cover image');
    expect(fixture.nativeElement.textContent).toContain('Preview');
    expect(fixture.nativeElement.textContent).toContain('cover.png');
    expect(fixture.nativeElement.textContent).toContain('Image');
    expect(fixture.nativeElement.textContent).toContain('1.0 KB');
    expect(fixture.nativeElement.querySelector('app-status-badge')?.textContent).toContain('Staff only');
    expect(fixture.nativeElement.querySelector('.cover-preview')?.getAttribute('aria-label')).toBe('Preview Cover image');
  });

  it('opens the cover preview from the image and shared icon action', () => {
    const previews: EventMedia[] = [];
    fixture.componentInstance.previewRequested.subscribe(item => previews.push(item));
    fixture.nativeElement.querySelector('.cover-preview').click();
    fixture.nativeElement.querySelector('.cover-media-actions button').click();
    expect(previews).toEqual([image, image]);
  });

  it('shows cover edit and remove icons only when media management is authorized', () => {
    expect(fixture.nativeElement.querySelectorAll('.cover-media-actions button').length).toBe(1);
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.cover-media-actions button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(3);
    expect(buttons[1].getAttribute('aria-label')).toBe('Edit details for Cover image');
    expect(buttons[2].classList.contains('crm-button--destructive-outline')).toBe(true);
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

  it('exposes gallery reorder controls only when explicitly authorized and forwards the selected direction', () => {
    fixture.componentRef.setInput('media', [
      image,
      { ...galleryVideo, id: 3, public_id: 'media-3', display_order: 0 },
      { ...galleryVideo, id: 4, public_id: 'media-4', display_order: 0 },
    ]);
    const moveEvents: Array<{ item: EventMedia; direction: 'up' | 'down' }> = [];
    fixture.componentInstance.moveRequested.subscribe(value => moveEvents.push(value));
    fixture.componentRef.setInput('canReorder', true);
    fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('app-event-media-card');
    const laterButton = cards[0].querySelector('.reorder-actions button:nth-child(2)') as HTMLButtonElement;
    expect(laterButton).toBeTruthy();
    laterButton.click();
    expect(moveEvents).toEqual([{ item: expect.objectContaining({ id: 3 }), direction: 'down' }]);
  });

  it('sorts cards by confirmed display order and recalculates boundary controls after input changes', () => {
    const first = { ...galleryVideo, id: 3, public_id: 'media-3', title: 'First video', display_order: 0 };
    const middle = { ...galleryVideo, id: 4, public_id: 'media-4', title: 'Second video', display_order: 1 };
    fixture.componentRef.setInput('media', [middle, first]);
    fixture.componentRef.setInput('canReorder', true);
    fixture.detectChanges();

    let cards = Array.from(fixture.nativeElement.querySelectorAll('.media-card')) as HTMLElement[];
    expect(cards.map(card => card.querySelector('.thumbnail')?.getAttribute('aria-label'))).toEqual(['Preview First video', 'Preview Second video']);
    expect((cards[0].querySelector('.reorder-actions button') as HTMLButtonElement).disabled).toBe(true);
    expect((cards[1].querySelector('.reorder-actions button:nth-child(2)') as HTMLButtonElement).disabled).toBe(true);

    fixture.componentRef.setInput('media', [
      { ...first, display_order: 1 },
      { ...middle, display_order: 0 },
    ]);
    fixture.detectChanges();
    cards = Array.from(fixture.nativeElement.querySelectorAll('.media-card')) as HTMLElement[];
    expect(cards.map(card => card.querySelector('.thumbnail')?.getAttribute('aria-label'))).toEqual(['Preview Second video', 'Preview First video']);
    expect((cards[0].querySelector('.reorder-actions button') as HTMLButtonElement).disabled).toBe(true);
    expect((cards[0].querySelector('.reorder-actions button:nth-child(2)') as HTMLButtonElement).disabled).toBe(false);
    expect((cards[1].querySelector('.reorder-actions button') as HTMLButtonElement).disabled).toBe(false);
    expect((cards[1].querySelector('.reorder-actions button:nth-child(2)') as HTMLButtonElement).disabled).toBe(true);
  });
});
