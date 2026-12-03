import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MediaFilePickerComponent } from './media-file-picker.component';

describe('MediaFilePickerComponent', () => {
  let fixture: ComponentFixture<MediaFilePickerComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MediaFilePickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(MediaFilePickerComponent);
    fixture.componentRef.setInput('inputId', 'cover-upload');
    fixture.componentRef.setInput('accept', 'image/jpeg,image/png,image/webp');
    fixture.componentRef.setInput('title', 'Choose a cover image');
    fixture.componentRef.setInput('instructions', 'Click to browse or drag and drop');
    fixture.componentRef.setInput('supportedFormats', 'JPEG, PNG or WebP · Images up to 10 MB');
  });

  it('shows the compact shared dropzone while no file is selected', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.media-upload-area')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Choose a cover image');
  });

  it('renders the shared selected-file presentation when a file is selected', () => {
    fixture.componentRef.setInput('file', new File(['image'], 'cover.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-selected-file-preview')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.media-upload-area')).toBeNull();
  });

  it('opens its owned file input from Change and accepts a second selection', () => {
    const first = new File(['first'], 'first.png', { type: 'image/png' });
    const second = new File(['second'], 'second.png', { type: 'image/png' });
    fixture.componentRef.setInput('file', first);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fixture.nativeElement.querySelector('.selected-file-card__actions button').click();
    expect(click).toHaveBeenCalledOnce();

    const selected: File[] = [];
    fixture.componentInstance.selected.subscribe(file => { if (file) selected.push(file); });
    Object.defineProperty(input, 'files', { configurable: true, value: [second] });
    input.dispatchEvent(new Event('change'));
    expect(selected).toEqual([second]);
    expect(input.value).toBe('');
  });
});
