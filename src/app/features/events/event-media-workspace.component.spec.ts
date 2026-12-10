import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMedia } from '../../core/events/events.types';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';

describe('EventMediaWorkspaceComponent', () => {
  let fixture: ComponentFixture<EventMediaWorkspaceComponent>;
  const image: EventMedia = {
    id: 1, public_id: 'media-1', event: 5, series: null, purpose: 'COVER', media_kind: 'IMAGE',
    source_type: 'UPLOAD', external_provider: '', external_video_id: '', original_filename: 'cover.png',
    mime_type: 'image/png', file_size: 1024, title: 'Cover image', caption: '', alt_text: 'Event cover',
    display_order: 0, revision: 1, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  };
  const galleryVideo: EventMedia = {
    ...image, id: 2, public_id: 'media-2', purpose: 'GALLERY', media_kind: 'VIDEO', source_type: 'EXTERNAL',
    external_provider: 'YOUTUBE', external_video_id: 'video-2', original_filename: '', title: '',
  };
  const resource: EventMedia = {
    ...image, id: 8, public_id: 'media-8', purpose: 'RESOURCE', media_kind: 'DOCUMENT',
    original_filename: 'agenda.pdf', mime_type: 'application/pdf', file_size: 2048, title: 'Agenda',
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
    expect(fixture.nativeElement.querySelector('.cover-preview')?.getAttribute('aria-label')).toBe('Preview Cover image');
    expect(fixture.nativeElement.textContent).toContain('cover.png');
    expect(fixture.nativeElement.textContent).toContain('Image');
    expect(fixture.nativeElement.textContent).toContain('1.0 KB');
    expect(fixture.nativeElement.querySelector('app-status-badge')?.textContent).toContain('Staff only');
    expect(fixture.nativeElement.querySelector('.cover-preview')?.getAttribute('aria-label')).toBe('Preview Cover image');
    const copy = fixture.nativeElement.querySelector('.cover-card .media-copy') as HTMLElement;
    expect(copy.children[2].tagName.toLowerCase()).toBe('app-status-badge');
    expect(copy.querySelector('.cover-media-actions')).toBeTruthy();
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
    fixture.componentRef.setInput('media', [image, resource]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.resource-list .resource-media-actions')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.resource-list .media-card__actions')).toBeNull();
  });

  it('allows the Event Series media editor to expose edit details without exposing removal or section management', () => {
    const edits: EventMedia[] = [];
    fixture.componentInstance.editRequested.subscribe(item => edits.push(item));
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    const actions = fixture.nativeElement.querySelectorAll('.cover-media-actions button') as NodeListOf<HTMLButtonElement>;
    expect(actions.length).toBe(2);
    expect(actions[1].getAttribute('aria-label')).toBe('Edit details for Cover image');
    actions[1].click();
    expect(edits).toEqual([image]);
    expect(fixture.nativeElement.querySelectorAll('.section-action').length).toBe(0);
  });

  it('uses shared inline resource actions, human-readable type, metadata, and download event', () => {
    fixture.componentRef.setInput('media', [resource]);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.resource-list app-event-media-actions button') as NodeListOf<HTMLButtonElement>;
    expect(fixture.nativeElement.textContent).toContain('PDF document');
    expect(fixture.nativeElement.textContent).not.toContain('application/pdf');
    expect(fixture.nativeElement.textContent).toContain('2.0 KB');
    expect(fixture.nativeElement.querySelector('.resource-icon svg')).toBeTruthy();
    expect(buttons.length).toBe(2);
    expect(buttons[1].getAttribute('aria-label')).toBe('Download Agenda');
    expect(buttons[1].title).toBe('Download Agenda');
    const downloads: EventMedia[] = [];
    fixture.componentInstance.downloadRequested.subscribe(item => downloads.push(item));
    buttons[1].click();
    expect(downloads).toEqual([resource]);
  });

  it('hides download for non-upload resources and exposes management actions only with permission', () => {
    fixture.componentRef.setInput('media', [{ ...resource, source_type: 'EXTERNAL' }]);
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.resource-list app-event-media-actions button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(3);
    expect(Array.from(buttons).some(button => button.getAttribute('aria-label')?.startsWith('Download '))).toBe(false);
    expect(buttons[1].getAttribute('aria-label')).toBe('Edit details for Agenda');
    expect(buttons[2].classList.contains('crm-button--destructive-outline')).toBe(true);
  });

  it('keeps section heading descriptions and actions grouped with the section title', () => {
    expect(fixture.nativeElement.querySelectorAll('.section-heading h2').length).toBe(3);
    expect(fixture.nativeElement.querySelector('#media-heading-RESOURCE')?.textContent).toContain('Resources');
  });

  it('keeps labeled section-level add and replace actions with icons when management is allowed', () => {
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
    const actions = Array.from(fixture.nativeElement.querySelectorAll('.section-action')) as HTMLButtonElement[];
    expect(actions.map(button => button.textContent?.trim())).toEqual(['Replace image', 'Add gallery media', 'Add resource']);
    expect(actions.every(button => button.querySelector('svg'))).toBe(true);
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
