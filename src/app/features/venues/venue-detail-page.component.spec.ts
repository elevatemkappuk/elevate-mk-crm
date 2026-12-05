import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { VenueDetailPageComponent } from './venue-detail-page.component';

describe('VenueDetailPageComponent protected photograph preview', () => {
  const allowed = signal(true);
  let fixture: ComponentFixture<VenueDetailPageComponent>;
  let component: VenueDetailPageComponent;
  const photo = { id: 12, is_active: true, is_cover: true } as any;

  beforeEach(() => {
    allowed.set(true);
    TestBed.configureTestingModule({
      imports: [VenueDetailPageComponent],
      providers: [
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: (name: string) => name === 'EVENTS_VENUE_OPERATIONS_READ' ? allowed() : true } },
        { provide: VenueService, useValue: {
          get: () => of({ name: 'Test venue', lifecycle_state: 'ACTIVE' }), spaces: () => of([]), layouts: () => of([]),
          associations: () => of({ events: [], series: [] }), activity: () => of([]), dependencies: () => of({}),
          rates: () => of([]), photos: () => of([photo]), contacts: () => of([]),
          photoPreviewUrl: (venueId: number, photoId: number) => `/api/v1/venues/${venueId}/photos/${photoId}/preview/`,
        } },
        { provide: Router, useValue: { navigate: () => Promise.resolve(true) } },
        { provide: ActivatedRoute, useValue: {
          snapshot: { paramMap: { get: () => '7' }, queryParamMap: { get: () => null } },
        } },
      ],
    });
    fixture = TestBed.createComponent(VenueDetailPageComponent);
    component = fixture.componentInstance;
  });

  it('uses the authenticated API preview URL without creating a JavaScript object URL', () => {
    expect(component.photoUrl(photo)).toBe('/api/v1/venues/7/photos/12/preview/');
  });

  it('renders a credentialed image request and changes to a retry state after image failure', () => {
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.overview-cover img') as HTMLImageElement;
    expect(image.getAttribute('crossorigin')).toBe('use-credentials');
    expect(image.getAttribute('src')).toBe('/api/v1/venues/7/photos/12/preview/');
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cover preview unavailable.');
    const retry = fixture.nativeElement.querySelector('.overview-cover button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.overview-cover img') as HTMLImageElement).getAttribute('src')).toContain('preview_attempt=1');
  });

  it('shows a retryable error and retries through a fresh non-cached request URL', () => {
    component.photos.set([photo]);
    component.markPhotoPreviewFailed(photo);
    expect(component.photoPreviewFailed(photo)).toBe(true);
    component.retryPhotoPreview(photo);
    expect(component.photoPreviewFailed(photo)).toBe(false);
    expect(component.photoUrl(photo)).toBe('/api/v1/venues/7/photos/12/preview/?preview_attempt=1');
  });

  it('does not record image failures or retry after operations access is lost', () => {
    component.photos.set([photo]);
    allowed.set(false);
    component.markPhotoPreviewFailed(photo);
    component.retryPhotoPreview(photo);
    expect(component.photoPreviewFailed(photo)).toBe(false);
    expect(component.photoUrl(photo)).toBe('/api/v1/venues/7/photos/12/preview/');
  });

  it('clears displayed protected photos when the operations capability is revoked', () => {
    component.photos.set([photo]);
    allowed.set(false);
    fixture.detectChanges();
    expect(component.photos()).toEqual([]);
  });
});
