import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { LayoutAssignmentDrawerComponent } from './layout-assignment-drawer.component';

describe('LayoutAssignmentDrawerComponent', () => {
  let fixture: ComponentFixture<LayoutAssignmentDrawerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutAssignmentDrawerComponent],
      providers: [
        { provide: CatalogueService, useValue: { createLayout: () => of({ public_id: 'new', name: 'Boardroom', slug: 'boardroom', description: '', icon_identifier: 'boardroom', is_active: true, display_order: 1 }) } },
        { provide: ToastService, useValue: { success: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LayoutAssignmentDrawerComponent);
    fixture.componentRef.setInput('canManage', true);
    fixture.componentRef.setInput('layoutTypes', [{ public_id: 'one', name: 'Theatre', slug: 'theatre', description: 'Rows facing a presentation area.', icon_identifier: 'theatre', is_active: true, display_order: 1, created_at: '', updated_at: '' }]);
    fixture.detectChanges();
    fixture.componentInstance.initialize();
  });

  it('uses catalogue layout names and requires positive capacity', () => {
    expect(fixture.componentInstance.selectedSlug()).toBe('theatre');
    fixture.componentInstance.submit();
    expect(fixture.componentInstance.error()).toContain('positive');
  });

  it('does not infer capacity from the illustration', () => {
    fixture.componentInstance.select('theatre');
    fixture.componentInstance.capacity.set(120);
    fixture.componentInstance.submit();
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('exposes the selected catalogue description separately from the option cards', () => {
    expect(fixture.componentInstance.selectedType()?.description).toBe('Rows facing a presentation area.');
    fixture.componentInstance.select('theatre');
    expect(fixture.componentInstance.selectedType()?.slug).toBe('theatre');
  });

  it('preserves capacity when a permitted quick-created type is selected', () => {
    fixture.componentRef.setInput('canCatalogueManage', true);
    fixture.componentInstance.capacity.set(180);
    fixture.componentInstance.createName.set('Boardroom');
    fixture.componentInstance.startCreate();
    fixture.componentInstance.createLayout();
    expect(fixture.componentInstance.capacity()).toBe(180);
    expect(fixture.componentInstance.selectedSlug()).toBe('boardroom');
    expect(fixture.componentInstance.creating()).toBe(false);
  });

  it('projects assignment actions through the shared drawer footer slot', () => {
    const footer = fixture.nativeElement.querySelector('[drawerFooter]') as HTMLElement;
    expect(footer).not.toBeNull();
    expect(footer.querySelector('.crm-button--secondary')?.textContent).toContain('Cancel');
    expect(footer.querySelector('.crm-button--primary')?.textContent).toContain('Add layout');
  });
});
