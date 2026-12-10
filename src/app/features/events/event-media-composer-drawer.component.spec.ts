import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { EventMediaComposerDrawerComponent } from './event-media-composer-drawer.component';

describe('EventMediaComposerDrawerComponent', () => {
  it('keeps cover and resource uploads disabled until a file is selected', async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaComposerDrawerComponent, ReactiveFormsModule] }).compileComponents();
    const fixture = TestBed.createComponent(EventMediaComposerDrawerComponent);
    const form = new FormBuilder().nonNullable.group({ source_type: ['UPLOAD'], media_kind: ['IMAGE'], external_provider: ['YOUTUBE'], external_video_id: [''], title: [''], caption: [''], alt_text: [''], access_mode: ['STAFF_ONLY'] });
    fixture.componentRef.setInput('purpose', 'COVER');
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('formId', 'media-form');
    fixture.detectChanges();
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    fixture.componentRef.setInput('selectedFile', new File(['image'], 'cover.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });

  it('keeps external gallery media disabled until a supported reference is entered', async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaComposerDrawerComponent, ReactiveFormsModule] }).compileComponents();
    const fixture = TestBed.createComponent(EventMediaComposerDrawerComponent);
    const form = new FormBuilder().nonNullable.group({ source_type: ['EXTERNAL'], media_kind: ['VIDEO'], external_provider: ['YOUTUBE'], external_video_id: [''], title: [''], caption: [''], alt_text: [''], access_mode: ['STAFF_ONLY'] });
    fixture.componentRef.setInput('purpose', 'GALLERY');
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('formId', 'media-form');
    fixture.detectChanges();
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    form.controls.external_video_id.setValue('dQw4w9WgXcQ');
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });
});
