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
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VenueOperationsEditorComponent],
      providers: [
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: () => false } },
        { provide: VenueService, useValue: { get: () => of({ lifecycle_state: 'ACTIVE' }), spaces: () => of([]) } },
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
});
