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
    capabilities.set(['EVENTS_FACILITY_CATALOGUE_MANAGE']);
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
    expect(fixture.nativeElement.querySelector('.crm-page-heading .crm-button')?.classList.contains('crm-button--brand')).toBe(true);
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

  it('uses contextual counts and shared icon actions for facility rows', () => {
    fixture.componentInstance.items.set([{ id: 3, name: 'Chairs', category_public_id: null, description: '', is_active: true } as any]);
    fixture.detectChanges();

    expect(fixture.componentInstance.recordCountLabel()).toBe('1 facility');
    expect(fixture.componentInstance.emptyResultsLabel()).toBe('No facilities found');
    const actions = fixture.nativeElement.querySelectorAll('.catalogue-table .icon-button') as NodeListOf<HTMLButtonElement>;
    expect(actions).toHaveLength(3);
    expect(actions[0].getAttribute('aria-label')).toBe('Edit Chairs');
    expect(actions[1].getAttribute('aria-label')).toBe('View activity for Chairs');
    expect(actions[2].getAttribute('aria-label')).toBe('Deactivate Chairs');
    expect(actions[2].classList.contains('icon-button--destructive')).toBe(true);
  });

  it('uses the polished shared drawer copy and field guidance for adding a facility', () => {
    fixture.componentInstance.openCreate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.drawerTitle()).toBe('Add facility');
    expect(fixture.componentInstance.drawerDescription()).toBe('Create a facility to make it available for Venues and Spaces.');
    expect(host.querySelector('app-crm-drawer')).not.toBeNull();
    expect((host.querySelector('app-crm-drawer form input[placeholder]') as HTMLInputElement).placeholder).toBe('e.g. Wi-Fi');
    expect((host.querySelector('app-crm-drawer form textarea[placeholder]') as HTMLTextAreaElement).placeholder).toBe('Briefly describe this facility for staff and event planners.');
    expect(host.textContent).toContain('Category (optional)');
  });

  it('exposes the catalogue name control through the shared error association', () => {
    fixture.componentInstance.openCreate();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#catalogue-entry-form input') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toBe('catalogue-name-error');
    expect(fixture.nativeElement.querySelector('#catalogue-name-error')).not.toBeNull();
  });
});
