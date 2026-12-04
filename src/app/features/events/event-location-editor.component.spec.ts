import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventLocationEditorComponent, EventLocationEditorValue } from './event-location-editor.component';

describe('EventLocationEditorComponent', () => {
  let fixture: ComponentFixture<EventLocationEditorComponent>;
  let component: EventLocationEditorComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventLocationEditorComponent] }).compileComponents();
    fixture = TestBed.createComponent(EventLocationEditorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('emits reusable venue and space identifiers', () => {
    const changes: EventLocationEditorValue[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.updateSource('REUSABLE_VENUE');
    component.updateVenue('12');
    component.updateSpace('7');

    expect(changes.at(-1)).toEqual(expect.objectContaining({ location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7 }));
  });

  it('emits structured location fields without exposing a JSON editor', () => {
    const changes: EventLocationEditorValue[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.updateSource('ONE_OFF_STRUCTURED');
    component.updateDetail('address_line_1', '1 Market Street');
    component.updateDetail('latitude', '52.04');

    expect(changes.at(-1)).toEqual(expect.objectContaining({ location_source: 'ONE_OFF_STRUCTURED', location_details: expect.objectContaining({ address_line_1: '1 Market Street', latitude: 52.04 }) }));
  });
});
