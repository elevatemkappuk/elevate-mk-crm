import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VenuePhotoWriteDrawerComponent } from './venue-photo-write-drawer.component';

describe('VenuePhotoWriteDrawerComponent', () => {
  let fixture: ComponentFixture<VenuePhotoWriteDrawerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [VenuePhotoWriteDrawerComponent] });
    fixture = TestBed.createComponent(VenuePhotoWriteDrawerComponent);
    fixture.componentRef.setInput('mode', 'gallery');
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
  });

  it('requires a selected file for upload modes', () => {
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    fixture.componentRef.setInput('selectedFile', new File(['photo'], 'photo.jpg', { type: 'image/jpeg' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });

  it('allows metadata editing without a replacement file', () => {
    fixture.componentRef.setInput('mode', 'edit');
    fixture.detectChanges();
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });

  it('re-enables submission after a recoverable upload error', () => {
    fixture.componentInstance.submittedOnce = true;
    fixture.componentRef.setInput('error', 'The upload failed.');
    fixture.detectChanges();
    expect(fixture.componentInstance.submittedOnce).toBe(false);
  });
});
