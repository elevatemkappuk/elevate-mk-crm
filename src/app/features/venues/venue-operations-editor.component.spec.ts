import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { VenueService } from '../../core/venues/venue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { VenueOperationsEditorComponent } from './venue-operations-editor.component';

describe('VenueOperationsEditorComponent', () => {
  let fixture: ComponentFixture<VenueOperationsEditorComponent>;
  let impactCalls = 0;
  let assignmentCalls = 0;
  beforeEach(() => {
    impactCalls = 0;
    assignmentCalls = 0;
    TestBed.configureTestingModule({
      imports: [VenueOperationsEditorComponent],
      providers: [
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: () => true } },
        { provide: VenueService, useValue: { get: () => of({ lifecycle_state: 'ACTIVE' }), spaces: () => of([]), facilityDefinitions: () => of([]), layouts: () => of([]), facilities: () => of([]), rates: () => of([]), contacts: () => of([]), photos: () => of([]), bulkFacilityImpact: () => { impactCalls += 1; return of({ requested_count: 1, existing_active_count: 0, removed_assignment_count: 0, new_assignment_count: 1, impact_token: 'impact-1' }); }, bulkAssignFacilities: () => { assignmentCalls += 1; return of([]); } } },
        { provide: CatalogueService, useValue: { categories: () => of([]), facilities: () => of([]), layouts: () => of([]) } },
        { provide: ProtectedMediaService, useValue: {} },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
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
});
