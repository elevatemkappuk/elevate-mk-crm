import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventTag } from '../../core/events/events.types';
import { EventClassificationEditorComponent } from './event-classification-editor.component';

describe('EventClassificationEditorComponent', () => {
  let fixture: ComponentFixture<EventClassificationEditorComponent>;
  let service: { createCategory: ReturnType<typeof vi.fn>; createTag: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = {
      createCategory: vi.fn(() => of({ id: 7, name: 'Community Events', slug: 'community-events', description: '', is_active: true } as EventCategory)),
      createTag: vi.fn(() => of({ id: 8, name: 'Community', slug: 'community', is_active: true })),
    };
    await TestBed.configureTestingModule({
      imports: [EventClassificationEditorComponent],
      providers: [{ provide: EventsService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(EventClassificationEditorComponent);
    fixture.componentRef.setInput('canCreateCategory', true);
    fixture.componentRef.setInput('canCreateTag', true);
    fixture.detectChanges();
  });

  it('creates a category with a normalized API slug and emits the new value for selection', () => {
    const created: EventCategory[] = [];
    fixture.componentInstance.categoryCreated.subscribe(value => created.push(value));
    fixture.componentInstance.beginCreation('category');
    fixture.componentInstance.creationName.set(' Community Events ');
    fixture.componentInstance.creationDescription.set('Local community programme');
    fixture.componentInstance.submitCreation();

    expect(service.createCategory).toHaveBeenCalledWith({ name: 'Community Events', slug: 'community-events', description: 'Local community programme' });
    expect(created[0].id).toBe(7);
    expect(fixture.componentInstance.creationKind()).toBeNull();
  });

  it('does not open inline creation without taxonomy-management capability', () => {
    fixture.componentRef.setInput('canCreateTag', false);
    fixture.componentInstance.beginCreation('tag');
    expect(fixture.componentInstance.creationKind()).toBeNull();
  });

  it('uses the shared drawer presentation for tag quick creation and preserves the optional description', () => {
    fixture.componentInstance.beginCreation('tag');
    fixture.componentInstance.creationName.set('Leadership');
    fixture.componentInstance.creationDescription.set('Leadership and development topics');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('app-crm-drawer')).not.toBeNull();
    expect(host.textContent).toContain('Create a tag to describe event topics and interests.');
    expect((host.querySelector('textarea') as HTMLTextAreaElement).placeholder).toBe('Briefly describe the topic or interest this tag represents.');

    fixture.componentInstance.submitCreation();
    expect(service.createTag).toHaveBeenCalledWith({ name: 'Leadership', slug: 'leadership', description: 'Leadership and development topics' });
  });

  it('filters the tag catalogue and emits removal of selected tag chips', () => {
    const tags: EventTag[] = [
      { id: 1, name: 'Leadership', slug: 'leadership', description: '', is_active: true },
      { id: 2, name: 'Networking', slug: 'networking', description: '', is_active: true },
    ];
    fixture.componentRef.setInput('tags', tags);
    fixture.componentRef.setInput('selectedTagIds', [1]);
    fixture.detectChanges();
    fixture.componentInstance.tagSearch.set('network');
    expect(fixture.componentInstance.filteredTags().map(tag => tag.id)).toEqual([1, 2]);

    const changes: number[][] = [];
    fixture.componentInstance.tagsChange.subscribe(value => changes.push([...value]));
    fixture.componentInstance.removeTag(1);
    expect(changes).toEqual([[]]);
  });

  it('associates inline taxonomy name errors with the shared field error component', () => {
    fixture.componentInstance.beginCreation('category');
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#new-category-name') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toBe('new-category-name-error');
    expect(fixture.nativeElement.querySelector('#new-category-name-error')).not.toBeNull();
  });
});
