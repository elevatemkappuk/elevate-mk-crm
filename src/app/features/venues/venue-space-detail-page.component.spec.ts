import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { VenueSpaceDetailPageComponent } from './venue-space-detail-page.component';

describe('VenueSpaceDetailPageComponent protected photograph preview', () => {
  const allowed = signal(true);
  let fixture: ComponentFixture<VenueSpaceDetailPageComponent>;
  let component: VenueSpaceDetailPageComponent;
  const photo = { id: 15, is_active: true, is_cover: true } as any;

  beforeEach(() => {
    allowed.set(true);
    TestBed.configureTestingModule({
      imports: [VenueSpaceDetailPageComponent],
      providers: [
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: (name: string) => name === 'EVENTS_VENUE_OPERATIONS_READ' ? allowed() : true } },
        { provide: VenueService, useValue: {
          get: () => of({ name: 'Parent venue', lifecycle_state: 'ACTIVE' }), spaces: () => of([{ id: 4, name: 'Meeting room', lifecycle_state: 'ACTIVE' }]),
          spaceActivity: () => of([]), spaceDependencies: () => of({}), spacePhotos: () => of([photo]),
          spacePhotoPreviewUrl: (venueId: number, spaceId: number, photoId: number) => `/api/v1/venues/${venueId}/spaces/${spaceId}/photos/${photoId}/preview/`,
        } },
        { provide: Router, useValue: { navigate: () => Promise.resolve(true) } },
        { provide: ActivatedRoute, useValue: {
          snapshot: { paramMap: { get: (key: string) => key === 'venueId' ? '7' : '4' }, queryParamMap: { get: () => null } },
        } },
      ],
    });
    fixture = TestBed.createComponent(VenueSpaceDetailPageComponent);
    component = fixture.componentInstance;
  });

  it('uses the authenticated nested Space preview URL directly', () => {
    expect(component.photoUrl(photo)).toBe('/api/v1/venues/7/spaces/4/photos/15/preview/');
  });

  it('renders the native cover image with credentialed CORS', () => {
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.overview-cover img') as HTMLImageElement;
    expect(image.getAttribute('crossorigin')).toBe('use-credentials');
    expect(image.getAttribute('src')).toBe('/api/v1/venues/7/spaces/4/photos/15/preview/');
  });

  it('provides a retryable state without requesting a signed storage URL', () => {
    component.photos.set([photo]);
    component.markPhotoPreviewFailed(photo);
    expect(component.photoPreviewFailed(photo)).toBe(true);
    component.retryPhotoPreview(photo);
    expect(component.photoPreviewFailed(photo)).toBe(false);
    expect(component.photoUrl(photo)).toBe('/api/v1/venues/7/spaces/4/photos/15/preview/?preview_attempt=1');
  });

  it('clears protected Space photos when the operations capability is revoked', () => {
    component.photos.set([photo]);
    allowed.set(false);
    fixture.detectChanges();
    expect(component.photos()).toEqual([]);
  });
});
