import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMedia } from '../../core/events/events.types';
import { EventMediaCardComponent } from './event-media-card.component';

describe('EventMediaCardComponent', () => {
  let fixture: ComponentFixture<EventMediaCardComponent>;
  const item: EventMedia = { id: 1, public_id: 'media-1', event: 5, series: null, purpose: 'GALLERY', media_kind: 'IMAGE', source_type: 'UPLOAD', external_provider: '', external_video_id: '', original_filename: 'landscape.png', mime_type: 'image/png', file_size: 1024, title: '', caption: '', alt_text: '', display_order: 0, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '' };
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [EventMediaCardComponent] }).compileComponents(); fixture = TestBed.createComponent(EventMediaCardComponent); fixture.componentRef.setInput('item', item); fixture.componentRef.setInput('canManage', true); fixture.detectChanges(); });
  it('falls back to the original filename', () => { expect(fixture.nativeElement.textContent).toContain('landscape.png'); });
  it('disables unavailable reorder actions at the boundaries', () => { fixture.componentRef.setInput('isFirst', true); fixture.componentRef.setInput('isLast', false); fixture.detectChanges(); const buttons = fixture.nativeElement.querySelectorAll('.reorder-actions button'); expect(buttons[0].disabled).toBe(true); expect(buttons[1].disabled).toBe(false); });
  it('emits the existing preview action from the keyboard-accessible thumbnail', () => { let previewed = false; fixture.componentInstance.previewRequested.subscribe(() => previewed = true); fixture.nativeElement.querySelector('.thumbnail').click(); expect(previewed).toBe(true); expect(fixture.nativeElement.querySelector('.thumbnail').getAttribute('aria-label')).toContain('Preview'); });
  it('disables both reorder controls for a single item', () => { fixture.componentRef.setInput('isFirst', true); fixture.componentRef.setInput('isLast', true); fixture.detectChanges(); const buttons = fixture.nativeElement.querySelectorAll('.reorder-actions button'); expect(buttons[0].disabled).toBe(true); expect(buttons[1].disabled).toBe(true); });
});
