import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { signal } from '@angular/core';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { CatalogueAdminPageComponent } from './catalogue-admin-page.component';

describe('CatalogueAdminPageComponent', () => {
  let fixture: ComponentFixture<CatalogueAdminPageComponent>;
  const capabilities = signal<string[]>(['EVENTS_FACILITY_CATALOGUE_MANAGE']);
  const service = {
    facilities: () => of([]), categories: () => of([]), layouts: () => of([]), activity: () => of([]),
    createFacility: () => of({}), createCategory: () => of({}), createLayout: () => of({}),
  } as unknown as CatalogueService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CatalogueAdminPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { catalogueKind: 'facilities' } } } },
        { provide: CatalogueService, useValue: service },
        { provide: StaffAccessService, useValue: { hasCapability: (code: string) => capabilities().includes(code) } },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CatalogueAdminPageComponent);
    fixture.detectChanges();
  });

  it('allows an individually granted facility catalogue capability without a CRM role check', () => {
    expect(fixture.componentInstance.canManageCurrent()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Facilities');
  });

  it('does not require Venue operations read for catalogue management', () => {
    expect(fixture.componentInstance.canFacilities()).toBe(true);
    expect(capabilities()).not.toContain('EVENTS_VENUE_OPERATIONS_READ');
  });

  it('clears protected catalogue state when capability is revoked', () => {
    fixture.componentInstance.items.set([{ id: 3, name: 'Chairs', slug: 'chairs', category: null, category_public_id: null, description: '', is_active: true, created_at: '', updated_at: '' }]);
    capabilities.set([]);
    fixture.detectChanges();
    expect(fixture.componentInstance.items()).toEqual([]);
    expect(fixture.componentInstance.drawerOpen()).toBe(false);
  });
});
