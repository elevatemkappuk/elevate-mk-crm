import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EventsService } from '../../core/events/events.service';
import { EventCategory } from '../../core/events/events.types';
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
});
