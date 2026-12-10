import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMedia } from '../../core/events/events.types';
import { EventMediaCardComponent } from './event-media-card.component';

describe('EventMediaCardComponent', () => {
  let fixture: ComponentFixture<EventMediaCardComponent>;
  const item: EventMedia = { id: 1, public_id: 'media-1', event: 5, series: null, purpose: 'GALLERY', media_kind: 'IMAGE', source_type: 'UPLOAD', external_provider: '', external_video_id: '', original_filename: 'landscape.png', mime_type: 'image/png', file_size: 1024, title: '', caption: '', alt_text: '', display_order: 0, revision: 1, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '' };
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [EventMediaCardComponent] }).compileComponents(); fixture = TestBed.createComponent(EventMediaCardComponent); fixture.componentRef.setInput('item', item); fixture.componentRef.setInput('canManage', true); fixture.detectChanges(); });
  it('falls back to the original filename', () => { expect(fixture.nativeElement.textContent).toContain('landscape.png'); });
  it('disables unavailable reorder actions at the boundaries', () => { fixture.componentRef.setInput('canReorder', true); fixture.componentRef.setInput('isFirst', true); fixture.componentRef.setInput('isLast', false); fixture.detectChanges(); const buttons = fixture.nativeElement.querySelectorAll('.reorder-actions button'); expect(buttons[0].disabled).toBe(true); expect(buttons[1].disabled).toBe(false); });
  it('emits the existing preview action from the keyboard-accessible thumbnail', () => { let previewed = false; fixture.componentInstance.previewRequested.subscribe(() => previewed = true); fixture.nativeElement.querySelector('.thumbnail').click(); expect(previewed).toBe(true); expect(fixture.nativeElement.querySelector('.thumbnail').getAttribute('aria-label')).toContain('Preview'); });
  it('disables both reorder controls for a single item', () => { fixture.componentRef.setInput('canReorder', true); fixture.componentRef.setInput('isFirst', true); fixture.componentRef.setInput('isLast', true); fixture.detectChanges(); const buttons = fixture.nativeElement.querySelectorAll('.reorder-actions button'); expect(buttons[0].disabled).toBe(true); expect(buttons[1].disabled).toBe(true); });
  it('renders inline preview, edit and destructive remove icons with accessible labels and actions', () => {
    const emitted: string[] = [];
    fixture.componentRef.setInput('canReorder', true);
    fixture.componentRef.setInput('isFirst', false);
    fixture.componentRef.setInput('isLast', false);
    fixture.componentInstance.previewRequested.subscribe(() => emitted.push('preview'));
    fixture.componentInstance.editRequested.subscribe(() => emitted.push('edit'));
    fixture.componentInstance.removeRequested.subscribe(() => emitted.push('remove'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.media-actions-menu')).toBeNull();
    const footer = fixture.nativeElement.querySelector('.media-card__actions') as HTMLElement;
    expect(footer.children[0].classList.contains('reorder-actions')).toBe(true);
    expect(footer.children[1].classList.contains('media-card__item-actions')).toBe(true);
    const actions = fixture.nativeElement.querySelectorAll('.media-card__item-actions button') as NodeListOf<HTMLButtonElement>;
    expect(actions).toHaveLength(3);
    expect(actions[0].getAttribute('aria-label')).toBe('Preview landscape.png');
    expect(actions[0].title).toBeTruthy();
    expect(actions[1].getAttribute('aria-label')).toBe('Edit details for landscape.png');
    expect(actions[1].title).toBeTruthy();
    expect(actions[2].getAttribute('aria-label')).toBe('Remove landscape.png');
    expect(actions[2].classList.contains('crm-button--destructive-outline')).toBe(true);
    expect(actions[2].title).toBeTruthy();
    actions.forEach(button => button.click());
    expect(emitted).toEqual(['preview', 'edit', 'remove']);
  });
  it('keeps preview available but hides edit and remove icons for read-only users', () => {
    fixture.componentRef.setInput('canManage', false);
    fixture.detectChanges();
    const actions = fixture.nativeElement.querySelectorAll('.media-card__item-actions button') as NodeListOf<HTMLButtonElement>;
    expect(actions).toHaveLength(1);
    expect(actions[0].getAttribute('aria-label')).toBe('Preview landscape.png');
  });
  it('exposes the complete filename in a tooltip and accessible heading name when a title differs', () => {
    const filename = 'Community partnership programme — supporting documents and notes.pdf';
    fixture.componentRef.setInput('item', { ...item, title: 'Partnership materials', original_filename: filename });
    fixture.detectChanges();
    const heading = fixture.nativeElement.querySelector('.media-copy h3') as HTMLHeadingElement;
    expect(heading.title).toBe(filename);
    expect(heading.getAttribute('aria-label')).toContain(filename);
  });
});
