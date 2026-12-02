import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectedFilePreviewComponent } from './selected-file-preview.component';

describe('SelectedFilePreviewComponent', () => {
  let fixture: ComponentFixture<SelectedFilePreviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SelectedFilePreviewComponent] }).compileComponents();
    fixture = TestBed.createComponent(SelectedFilePreviewComponent);
    fixture.componentRef.setInput('file', new File(['image'], 'cover.webp', { type: 'image/webp' }));
    fixture.componentRef.setInput('inputId', 'cover-file');
  });

  it('presents human-readable image metadata', () => {
    expect(fixture.componentInstance.fileType()).toBe('WebP image');
    expect(fixture.componentInstance.fileSize()).toBe('5 bytes');
  });
});
