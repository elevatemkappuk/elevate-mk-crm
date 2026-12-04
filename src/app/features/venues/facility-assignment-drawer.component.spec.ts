import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { FacilityAssignmentDrawerComponent } from './facility-assignment-drawer.component';

describe('FacilityAssignmentDrawerComponent', () => {
  let fixture: ComponentFixture<FacilityAssignmentDrawerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FacilityAssignmentDrawerComponent],
      providers: [
        { provide: CatalogueService, useValue: { createFacility: () => of({ id: 4, name: 'Projector', is_active: true }) } },
        { provide: ToastService, useValue: { success: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(FacilityAssignmentDrawerComponent);
    fixture.componentRef.setInput('facilities', [
      { id: 1, name: 'Projector', slug: 'projector', category: null, category_public_id: null, description: '', is_active: true, created_at: '', updated_at: '' },
      { id: 2, name: 'Removed screen', slug: 'screen', category: null, category_public_id: null, description: '', is_active: true, created_at: '', updated_at: '' },
    ]);
    fixture.componentRef.setInput('assignments', [{ id: 10, venue: 7, facility: 1, is_active: true }]);
    fixture.detectChanges();
  });

  it('excludes active assignments while retaining selectable removed assignments', () => {
    fixture.componentRef.setInput('assignments', [
      { id: 10, venue: 7, facility: 1, is_active: true },
      { id: 11, venue: 7, facility: 2, is_active: false },
    ]);
    fixture.detectChanges();
    expect(fixture.componentInstance.visibleFacilities().map(item => item.id)).toEqual([2]);
    fixture.componentInstance.toggle(2);
    expect([...fixture.componentInstance.selected()]).toEqual([2]);
  });

  it('preserves selections while search changes', () => {
    fixture.componentInstance.toggle(2);
    fixture.componentInstance.search.set('projector');
    expect([...fixture.componentInstance.selected()]).toEqual([2]);
  });

  it('provides dynamic assignment labels and clears selection/search state', () => {
    expect(fixture.componentInstance.submitLabel()).toBe('Add facilities');
    fixture.componentInstance.toggle(2);
    expect(fixture.componentInstance.submitLabel()).toBe('Add 1 facility');
    fixture.componentInstance.search.set('screen');
    fixture.componentInstance.clearSearch();
    fixture.componentInstance.clearSelection();
    expect(fixture.componentInstance.search()).toBe('');
    expect(fixture.componentInstance.selectedCount()).toBe(0);
    expect(fixture.componentInstance.submitLabel()).toBe('Add facilities');
  });

  it('distinguishes preview preparation from the assignment mutation', () => {
    fixture.componentRef.setInput('assignmentPhase', 'preparing');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Preparing...');

    fixture.componentRef.setInput('assignmentPhase', 'adding');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Adding...');
  });
});
