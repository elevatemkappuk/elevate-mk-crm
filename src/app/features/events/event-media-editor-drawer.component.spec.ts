import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventMedia } from '../../core/events/events.types';
import { EventMediaDraft, EventMediaEditorDrawerComponent } from './event-media-editor-drawer.component';

describe('EventMediaEditorDrawerComponent', () => {
  let fixture: ComponentFixture<EventMediaEditorDrawerComponent>;
  const media: EventMedia = {
    id: 7, public_id: 'media-7', event: 5, series: null, purpose: 'RESOURCE', media_kind: 'DOCUMENT', source_type: 'UPLOAD',
    external_provider: '', external_video_id: '', original_filename: 'minutes.pdf', mime_type: 'application/pdf', file_size: 4096,
    title: '', caption: 'Existing caption', alt_text: 'Existing description', display_order: 0, revision: 1, access_mode: 'MEMBERS_ONLY', is_active: true, created_at: '', updated_at: '',
  };
  const draft: EventMediaDraft = { title: '', caption: 'Existing caption', alt_text: 'Existing description', access_mode: 'MEMBERS_ONLY', display_order: 0 };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaEditorDrawerComponent] }).compileComponents();
    fixture = TestBed.createComponent(EventMediaEditorDrawerComponent);
    fixture.componentRef.setInput('media', media);
    fixture.componentRef.setInput('draft', draft);
    fixture.componentRef.setInput('previewUrl', '/protected/media/7/preview/');
    fixture.detectChanges();
  });

  it('explains optional metadata and title fallback while preserving existing values', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('If left blank, the filename or video provider name is used');
    expect(root.querySelector<HTMLInputElement>('#event-media-title')?.value).toBe('');
    expect(root.querySelector<HTMLTextAreaElement>('#event-media-caption')?.value).toBe('Existing caption');
    expect(root.querySelector<HTMLInputElement>('#event-media-alt')?.value).toBe('Existing description');
    expect(root.querySelector<HTMLSelectElement>('#event-media-access')?.value).toBe('MEMBERS_ONLY');
    expect(root.textContent).toContain('Records the intended audience metadata; protected retrieval currently follows the existing Event permissions.');
  });

  it('forwards field edits, preview and save actions without owning backend behavior', () => {
    const changed: unknown[] = [];
    const previews: EventMedia[] = [];
    let saves = 0;
    fixture.componentInstance.draftChanged.subscribe(value => changed.push(value));
    fixture.componentInstance.previewRequested.subscribe(value => previews.push(value));
    fixture.componentInstance.saveRequested.subscribe(() => saves++);
    const title = fixture.nativeElement.querySelector('#event-media-title') as HTMLInputElement;
    title.value = 'New title';
    title.dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('.media-summary__preview') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('[drawerFooter] .crm-button--primary') as HTMLButtonElement).click();
    expect(changed).toEqual([{ field: 'title', value: 'New title' }]);
    expect(previews).toEqual([media]);
    expect(saves).toBe(1);
  });

  it('disables save and cancel while a save is in progress', () => {
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('[drawerFooter] button') as NodeListOf<HTMLButtonElement>;
    expect(Array.from(buttons).every(button => button.disabled)).toBe(true);
  });
});
