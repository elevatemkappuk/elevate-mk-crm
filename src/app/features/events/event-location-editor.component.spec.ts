import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { VenueSpace } from '../../core/venues/venue.types';
import { EventLocationEditorComponent, EventLocationEditorValue } from './event-location-editor.component';

describe('EventLocationEditorComponent', () => {
  let fixture: ComponentFixture<EventLocationEditorComponent>;
  let component: EventLocationEditorComponent;
  let spaces: Subject<VenueSpace[]>;

  beforeEach(async () => {
    spaces = new Subject<VenueSpace[]>();
    await TestBed.configureTestingModule({
      imports: [EventLocationEditorComponent],
      providers: [
        { provide: StaffAccessService, useValue: { hasCapability: () => false } },
        { provide: VenueService, useValue: { spaces: () => spaces.asObservable() } },
      ],
    }).compileComponents();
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

  it('keeps format, source and incompatible location values consistent', () => {
    const changes: EventLocationEditorValue[] = [];
    component.valueChange.subscribe(value => changes.push(value));
    component.updateFormat('ONLINE');
    expect(changes.at(-1)).toEqual(expect.objectContaining({ format: 'ONLINE', location_source: 'ONLINE', venue: null, venue_space: null, location_name: '' }));
    component.updateFormat('IN_PERSON');
    component.updateLocationType('ONE_OFF');
    expect(changes.at(-1)).toEqual(expect.objectContaining({ format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null }));
  });

  it('defaults one-off country presentation to the United Kingdom', () => {
    expect(component.details().country_code).toBe('GB');
  });

  it('defaults new records to an in-person existing-venue selection without choosing a venue', () => {
    expect(component.format()).toBe('IN_PERSON');
    expect(component.locationType()).toBe('VENUE');
    expect(component.venueId()).toBeNull();
    expect(component.isReusable()).toBe(true);
    expect(component.isOneOff()).toBe(false);
  });

  it('uses the creation default when the parent form has not persisted a location source yet', () => {
    fixture.componentRef.setInput('value', {
      format: 'IN_PERSON', location_source: null, venue: null, venue_space: null,
      location_name: '', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    fixture.detectChanges();

    expect(component.locationType()).toBe('VENUE');
    expect(component.isReusable()).toBe(true);
  });

  it('preserves a saved one-off location instead of applying creation defaults', () => {
    fixture.componentRef.setInput('value', {
      format: 'IN_PERSON',
      location_source: 'ONE_OFF_STRUCTURED',
      venue: null,
      venue_space: null,
      location_name: 'Temporary hall',
      location_details: { address_line_1: '1 Market Street', country_code: 'IE' },
      online_platform: '',
      online_join_url: '',
      online_access_instructions: '',
    });
    fixture.detectChanges();

    expect(component.locationType()).toBe('ONE_OFF');
    expect(component.locationName()).toBe('Temporary hall');
    expect(component.details().country_code).toBe('IE');
  });

  it('keeps a persisted reusable Venue and Space selection when the options arrive asynchronously', () => {
    fixture.componentRef.setInput('value', {
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    fixture.detectChanges();
    const venueSelect = fixture.nativeElement.querySelector('#location-venue') as HTMLSelectElement;
    const spaceSelect = fixture.nativeElement.querySelector('#location-space') as HTMLSelectElement;
    expect(venueSelect.value).toBe('');
    expect(spaceSelect.value).toBe('');

    fixture.componentRef.setInput('venues', [{ id: 12, name: 'Civic Hall', town: 'Milton Keynes', address_line_1: '1 Market Street', postcode: 'MK1 1AA', country_code: 'GB' }]);
    fixture.detectChanges();
    expect(venueSelect.value).toBe('12');

    spaces.next([{ id: 7, venue: 12, name: 'Main room', lifecycle_state: 'ACTIVE', is_active: true }]);
    fixture.detectChanges();

    expect(component.venueId()).toBe(12);
    expect(component.spaceId()).toBe(7);
    expect(spaceSelect.value).toBe('7');
    expect(component.selectedVenueSummary()).toContain('1 Market Street');
  });

  it('normalizes persisted string identifiers before binding the selectors', () => {
    fixture.componentRef.setInput('value', {
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: '', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    fixture.detectChanges();
    component.updateVenue('12');
    component.updateSpace('7');

    expect(component.venueId()).toBe(12);
    expect(component.spaceId()).toBe(7);
  });
});
