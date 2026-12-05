import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventCategory } from '../../core/events/events.types';
import { ToastService } from '../../shared/ui/toast.service';
import { EventTaxonomyAdminPageComponent } from './event-taxonomy-admin-page.component';

describe('EventTaxonomyAdminPageComponent', () => {
  let fixture: ComponentFixture<EventTaxonomyAdminPageComponent>;
  let service: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    const category: EventCategory = { id: 1, name: 'Community', slug: 'community', description: '', is_active: true };
    service = {
      listCategories: vi.fn(() => of([category])), listTags: vi.fn(() => of([])),
      categoryImpact: vi.fn(() => of({ taxonomy_type: 'EventCategory', id: 1, updated_at: '2030-01-01T00:00:00Z', impact: { event_count: 0, active_event_count: 0, series_count: 0, active_series_count: 0, impact_token: 'token' } })),
      tagImpact: vi.fn(() => of({ taxonomy_type: 'EventTag', id: 1, updated_at: '2030-01-01T00:00:00Z', impact: { event_count: 0, active_event_count: 0, series_count: 0, active_series_count: 0, impact_token: 'token' } })),
      createCategory: vi.fn(() => of({ id: 2, name: 'Learning', slug: 'learning', description: '', is_active: true })),
      createTag: vi.fn(() => of({ id: 2, name: 'Learning', slug: 'learning', is_active: true })),
      updateCategory: vi.fn(() => of(category)), updateTag: vi.fn(() => of({ id: 1, name: 'Community', slug: 'community', is_active: true })),
      categoryLifecycle: vi.fn(() => of({ ...category, is_active: false })), tagLifecycle: vi.fn(),
      categoryActivity: vi.fn(() => of([])), tagActivity: vi.fn(() => of([])),
    };
    await TestBed.configureTestingModule({
      imports: [EventTaxonomyAdminPageComponent],
      providers: [provideRouter([]), { provide: EventsService, useValue: service }, { provide: ActivatedRoute, useValue: { snapshot: { data: { taxonomyKind: 'categories' } } } }, { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } }, { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } }],
    }).compileComponents();
    fixture = TestBed.createComponent(EventTaxonomyAdminPageComponent);
    fixture.detectChanges();
  });

  it('creates and presents an active category with association-aware lookup', () => {
    const page = fixture.componentInstance;
    page.openCreate(); page.name.set('Learning'); page.create();
    expect(service['createCategory']).toHaveBeenCalledWith({ name: 'Learning', slug: 'learning', description: '' });
    expect(page.items().map(item => item.name)).toContain('Learning');
    expect(service['categoryImpact']).toHaveBeenCalled();
  });

  it('keeps category lifecycle actions behind impact confirmation metadata', () => {
    const page = fixture.componentInstance;
    page.requestLifecycle(page.items()[0]);
    expect(page.confirm()?.action).toBe('deactivate');
    page.confirmReason.set('No longer used'); page.confirmMutation();
    expect(service['categoryLifecycle']).toHaveBeenCalledWith(1, 'deactivate', expect.objectContaining({ reason: 'No longer used', impact_token: 'token' }));
  });

  it('presents route-specific management content without technical classification tabs or slug fields', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent).toContain('Event categories');
    expect(host.textContent).not.toContain('Event classification types');
    expect(host.textContent).not.toContain('Slug preview');
    expect(host.querySelector('caption')?.classList.contains('visually-hidden')).toBe(true);
    expect(host.querySelector('.crm-page-heading button.crm-button')?.classList.contains('crm-button--brand')).toBe(true);
    expect((host.querySelector('input[type="search"]') as HTMLInputElement).placeholder).toBe('Search categories...');
    expect(host.querySelectorAll('thead th').length).toBe(5);
    expect(host.querySelectorAll('col.equal-column').length).toBe(4);
    expect(host.querySelector('col.actions-column')).not.toBeNull();
    expect(fixture.componentInstance.pluralLabel(0)).toBe('categories');
    expect(fixture.componentInstance.pluralLabel(1)).toBe('category');
    expect(fixture.componentInstance.pluralLabel(10)).toBe('categories');

    fixture.componentInstance.kind.set('tags');
    fixture.detectChanges();
    expect(host.querySelector('h1')?.textContent).toContain('Event tags');
    expect((host.querySelector('input[type="search"]') as HTMLInputElement).placeholder).toBe('Search tags...');
    expect(fixture.componentInstance.pluralLabel(0)).toBe('tags');
    expect(fixture.componentInstance.pluralLabel(1)).toBe('tag');
    expect(fixture.componentInstance.pluralLabel(15)).toBe('tags');
  });

  it('uses contextual shared-drawer copy and field guidance for categories and tags', () => {
    const page = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;

    expect(page.drawerTitle()).toBe('Add category');
    expect(page.drawerDescription()).toBe('Create a category to classify Events and Event Series.');
    page.openCreate();
    fixture.detectChanges();
    expect((host.querySelector('app-crm-drawer input[placeholder]') as HTMLInputElement).placeholder).toBe('e.g. Networking');
    expect((host.querySelector('app-crm-drawer textarea[placeholder]') as HTMLTextAreaElement).placeholder).toBe('Briefly describe the types of events in this category.');

    page.openEdit(page.items()[0]);
    expect(page.drawerTitle()).toBe('Edit category');
    expect(page.drawerDescription()).toBe('Update the name and description of this category.');

    page.kind.set('tags');
    page.openCreate();
    fixture.detectChanges();
    expect(page.drawerTitle()).toBe('Add tag');
    expect(page.drawerDescription()).toBe('Create a tag to describe event topics and interests.');
    expect((host.querySelector('app-crm-drawer input[placeholder]') as HTMLInputElement).placeholder).toBe('e.g. Leadership');
    expect((host.querySelector('app-crm-drawer textarea[placeholder]') as HTMLTextAreaElement).placeholder).toBe('Briefly describe the topic or interest this tag represents.');
  });
});
