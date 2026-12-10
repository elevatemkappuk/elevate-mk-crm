import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, Subject } from 'rxjs';
import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { VenueOperationsEditorComponent } from './venue-operations-editor.component';

describe('VenueOperationsEditorComponent', () => {
  let fixture: ComponentFixture<VenueOperationsEditorComponent>;
  let impactCalls = 0;
  let assignmentCalls = 0;
  let canRead: ReturnType<typeof signal<boolean>>;
  let reorderResponse: Subject<any>;
  beforeEach(() => {
    impactCalls = 0;
    assignmentCalls = 0;
    canRead = signal(true);
    reorderResponse = new Subject<any>();
    TestBed.configureTestingModule({
      imports: [VenueOperationsEditorComponent],
      providers: [
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: () => canRead() } },
        { provide: VenueService, useValue: { get: () => of({ lifecycle_state: 'ACTIVE' }), spaces: () => of([]), facilityDefinitions: () => of([]), layouts: () => of([]), facilities: () => of([]), rates: () => of([]), contacts: () => of([]), photos: () => of([]), photoPreviewUrl: () => '/api/v1/venues/7/photos/1/preview/', spacePhotoPreviewUrl: () => '/api/v1/venues/7/spaces/4/photos/1/preview/', reorderPhotos: () => reorderResponse.asObservable(), reorderSpacePhotos: () => reorderResponse.asObservable(), bulkFacilityImpact: () => { impactCalls += 1; return of({ requested_count: 1, existing_active_count: 0, removed_assignment_count: 0, new_assignment_count: 1, impact_token: 'impact-1' }); }, bulkAssignFacilities: () => { assignmentCalls += 1; return of([]); } } },
        { provide: CatalogueService, useValue: { categories: () => of([]), facilities: () => of([]), layouts: () => of([]) } },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map(), queryParamMap: new Map(), data: {} } } },
      ],
    });
    fixture = TestBed.createComponent(VenueOperationsEditorComponent);
    fixture.componentRef.setInput('venueId', 7);
    fixture.detectChanges();
  });

  it('initializes after the required parent input is assigned', () => {
    expect(fixture.componentInstance.venueId()).toBe(7);
    expect(fixture.componentInstance.layouts()).toEqual([]);
  });

  it('opens the shared facilities workflows without exposing inline forms', () => {
    fixture.componentInstance.openLayout();
    expect(fixture.componentInstance.layoutDrawerOpen()).toBe(true);
    fixture.componentInstance.closeLayoutDrawer();
    expect(fixture.componentInstance.layoutDrawerOpen()).toBe(false);

    fixture.componentInstance.openCatalogue();
    expect(fixture.componentInstance.catalogueDrawerOpen()).toBe(true);
    fixture.componentInstance.closeCatalogue();
    expect(fixture.componentInstance.catalogueDrawerOpen()).toBe(false);
  });

  it('uses the shared status badge tones for active and removed assignments', () => {
    expect(fixture.componentInstance.layoutStatusTone({ id: 1, layout_code: 'theatre', capacity: 10, is_active: true } as any)).toBe('success');
    expect(fixture.componentInstance.layoutStatusTone({ id: 2, layout_code: 'theatre', capacity: 10, is_active: false } as any)).toBe('muted');
    expect(fixture.componentInstance.facilityStatusTone({ id: 3, facility: 4, notes: '', is_active: true } as any)).toBe('success');
    expect(fixture.componentInstance.facilityStatusTone({ id: 4, facility: 5, notes: '', is_active: false } as any)).toBe('muted');
  });

  it('renders accessible icon actions for layout and facility assignments', () => {
    fixture.componentInstance.layouts.set([{ id: 1, layout_code: 'theatre', capacity: 10, is_active: true } as any]);
    fixture.componentInstance.facilities.set([{ id: 2, facility: 3, notes: '', is_active: true } as any]);
    fixture.detectChanges();

    const layoutActions = fixture.nativeElement.querySelectorAll('.compact-table--layouts .compact-cell--actions button') as NodeListOf<HTMLButtonElement>;
    const facilityActions = fixture.nativeElement.querySelectorAll('.compact-table--facilities .compact-cell--actions button') as NodeListOf<HTMLButtonElement>;
    expect(layoutActions[0].classList.contains('icon-button--primary')).toBe(true);
    expect(layoutActions[0].getAttribute('aria-label')).toBe('Edit layout theatre');
    expect(layoutActions[1].classList.contains('icon-button--destructive')).toBe(true);
    expect(layoutActions[1].getAttribute('title')).toBe('Remove layout theatre');
    expect(facilityActions[0].classList.contains('icon-button--primary')).toBe(true);
    expect(facilityActions[0].getAttribute('aria-label')).toBe('Edit facility notes for Facility #3');
  });

  it('renders contacts as separate aligned columns with optional-value dashes', () => {
    fixture.componentRef.setInput('activeTab', 'contacts');
    fixture.componentInstance.contacts.set([{ id: 1, venue: 7, name: 'Sarah Mitchell', role: 'Events manager', email: 'sarah@example.com', phone: '', notes: '', is_primary: true, is_active: true }]);
    fixture.detectChanges();

    const headings = Array.from(fixture.nativeElement.querySelectorAll('.compact-table--contacts .compact-row--heading span') as NodeListOf<Element>).map(item => item.textContent?.trim());
    expect(headings).toEqual(['Name', 'Role', 'Telephone', 'Email', 'Status', 'Actions']);
    const row = fixture.nativeElement.querySelector('.compact-table--contacts .compact-row:not(.compact-row--heading)') as HTMLElement;
    expect(row.querySelector('.compact-cell--role')?.textContent).toContain('Events manager');
    expect(row.querySelector('.compact-cell--phone')?.textContent).toContain('—');
    expect(row.querySelector('.compact-cell--email a')?.getAttribute('href')).toBe('mailto:sarah@example.com');
  });

  it('dispatches one ordinary assignment after a successful impact preview', () => {
    fixture.componentInstance.facilitySelectionOpen.set(true);
    fixture.componentInstance.submitFacilitySelection([2]);

    expect(impactCalls).toBe(1);
    expect(assignmentCalls).toBe(1);
    expect(fixture.componentInstance.bulkFacilityPhase()).toBeNull();
    expect(fixture.componentInstance.facilitySelectionOpen()).toBe(false);
  });

  it('uses contextual destructive confirmation content for layout removal', () => {
    fixture.componentInstance.confirmAction.set({ kind: 'layout', id: 4, label: 'Standing reception' });

    expect(fixture.componentInstance.confirmTitle()).toBe('Remove layout?');
    expect(fixture.componentInstance.confirmActionLabel()).toBe('Remove layout');
    expect(fixture.componentInstance.confirmVariant()).toBe('destructive');
    expect(fixture.componentInstance.confirmActionIconPath()).toContain('M4 7h16');
    expect(fixture.componentInstance.displayConfirmMessage()).toContain('remove “Standing reception” from this venue?');
    expect(fixture.componentInstance.displayConfirmMessage()).toContain('You can restore this layout later if needed.');
  });

  it('uses contextual destructive confirmation content for facility removal in a Space', () => {
    fixture.componentRef.setInput('spaceId', 12);
    fixture.componentInstance.confirmAction.set({ kind: 'facility', id: 9, label: 'Wi-Fi', active: true });

    expect(fixture.componentInstance.confirmTitle()).toBe('Remove facility?');
    expect(fixture.componentInstance.confirmActionLabel()).toBe('Remove facility');
    expect(fixture.componentInstance.confirmVariant()).toBe('destructive');
    expect(fixture.componentInstance.displayConfirmMessage()).toContain('remove “Wi-Fi” from this space?');
    expect(fixture.componentInstance.displayConfirmMessage()).toContain('You can restore this facility later if needed.');
  });

  it('renders separate cover and gallery photo workspaces', () => {
    fixture.componentRef.setInput('activeTab', 'photos');
    fixture.componentInstance.photos.set([{ id: 1, title: 'Cover', caption: '', alt_text: '', is_cover: true, is_active: true, mime_type: 'image/jpeg', file_size: 10, display_order: 0 } as any, { id: 2, title: 'Gallery', caption: '', alt_text: '', is_cover: false, is_active: true, mime_type: 'image/jpeg', file_size: 10, display_order: 1 } as any]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cover photograph');
    expect(fixture.nativeElement.textContent).toContain('Gallery (1)');
    expect(fixture.nativeElement.textContent).not.toContain('Show removed');
    expect(fixture.nativeElement.textContent).not.toContain('No caption provided');
    expect(fixture.nativeElement.querySelector('.photo-cover .cover-media-actions')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.photo-cover .photo-card__actions')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('app-event-media-actions').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelectorAll('input[type="file"]').length).toBe(0);
  });

  it('uses contextual destructive confirmation content for photo removal', () => {
    fixture.componentInstance.confirmAction.set({ kind: 'photo', id: 3, label: 'Entrance', active: true });
    expect(fixture.componentInstance.confirmTitle()).toBe('Remove photograph?');
    expect(fixture.componentInstance.confirmActionLabel()).toBe('Remove photograph');
    expect(fixture.componentInstance.confirmVariant()).toBe('destructive');
    expect(fixture.componentInstance.displayConfirmMessage()).toContain('remove “Entrance” from this venue?');
  });

  it('uses the authenticated preview endpoint directly for cover and gallery photos', () => {
    const instance = fixture.componentInstance as any;
    const cover = { id: 1, is_cover: true, is_active: true, mime_type: 'image/jpeg' } as any;
    const gallery = { id: 2, is_cover: false, is_active: true, mime_type: 'image/jpeg' } as any;
    instance.applyPhotoCollection([cover, gallery]);

    expect(instance.securePreview(cover)).toBe('/api/v1/venues/7/photos/1/preview/');
    expect(instance.securePreview(gallery)).toBe('/api/v1/venues/7/photos/1/preview/');
  });

  it('shows a retry state for a failed native preview and retries through a fresh request URL', () => {
    const instance = fixture.componentInstance as any;
    const cover = { id: 1, is_cover: true, is_active: true, mime_type: 'image/jpeg' } as any;
    instance.applyPhotoCollection([cover]);
    instance.markPhotoPreviewFailed(cover);

    expect(instance.photoPreviewFailed(cover)).toBe(true);
    instance.retryPhoto(cover);
    expect(instance.securePreview(cover)).toBe('/api/v1/venues/7/photos/1/preview/?preview_attempt=1');
    expect(instance.photoPreviewFailed(cover)).toBe(false);
  });

  it('discards a late gallery reorder response after protected access is revoked', () => {
    fixture.componentRef.setInput('activeTab', 'photos');
    const photo = { id: 2, title: 'Gallery', caption: '', alt_text: '', is_cover: false, is_active: true, mime_type: 'image/jpeg', file_size: 10, display_order: 0 } as any;
    const other = { id: 3, title: 'Other', caption: '', alt_text: '', is_cover: false, is_active: true, mime_type: 'image/jpeg', file_size: 10, display_order: 1 } as any;
    fixture.componentInstance.photos.set([photo, other]);
    fixture.componentInstance.reorder(photo, 1);
    canRead.set(false);
    reorderResponse.next([photo]);
    expect(fixture.componentInstance.photos()).toEqual([]);
  });
});
