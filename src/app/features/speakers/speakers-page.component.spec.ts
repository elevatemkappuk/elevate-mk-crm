import { convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ActivatedRoute, Router } from '@angular/router';
import { PeopleService } from '../../core/people/people.service';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { EventsService } from '../../core/events/events.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SpeakersPageComponent } from './speakers-page.component';

describe('SpeakersPageComponent directory filters', () => {
  let router: { navigate: ReturnType<typeof vi.fn> };
  beforeEach(async () => {
    router = { navigate: vi.fn(() => Promise.resolve(true)) };
    await TestBed.configureTestingModule({
      imports: [SpeakersPageComponent],
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: () => true } },
        { provide: PeopleService, useValue: { getIndustries: () => of([]), getSkills: () => of([]) } },
        { provide: SpeakerService, useValue: { list: () => of({ count: 0, next: null, previous: null, results: [] }), photoPreviewUrl: () => '' } },
        { provide: EventsService, useValue: { list: () => of({ count: 0, next: null, previous: null, results: [] }), listSeries: () => of({ count: 0, next: null, previous: null, results: [] }), get: () => of({ id: 4, name: 'Event' }), getSeries: () => of({ id: 5, title: 'Series' }) } },
      ],
    }).compileComponents();
  });

  it('counts advanced filters and restores a clearable URL-backed filter state', () => {
    const fixture = TestBed.createComponent(SpeakersPageComponent);
    const component = fixture.componentInstance;
    component.query.set({ ...component.query(), privacy: 'restricted', event: 4 });
    expect(component.activeAdvancedFilterCount()).toBe(2);
    component.clearFilters();
    expect(router.navigate).toHaveBeenCalled();
  });

  it('includes non-default sorting in the advanced filter count and clears it', () => {
    const fixture = TestBed.createComponent(SpeakersPageComponent);
    const component = fixture.componentInstance;
    component.query.set({ ...component.query(), ordering: '-name' });
    expect(component.activeAdvancedFilterCount()).toBe(1);
    component.clearFilters();
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: expect.objectContaining({ ordering: null, page: null, page_size: null }) }));
  });

  it('keeps backend identifiers while exposing resource labels from authorized lookups', () => {
    const fixture = TestBed.createComponent(SpeakersPageComponent);
    const component = fixture.componentInstance;
    component.eventsOptions.set([{ id: 4, name: 'Launch Event' } as any]);
    component.seriesOptions.set([{ id: 5, title: 'Quarterly Series' } as any]);
    component.query.set({ ...component.query(), event: 4, event_series: 5 });
    expect(component.eventLabel()).toBe('Launch Event');
    expect(component.seriesLabel()).toBe('Quarterly Series');
    expect(component.query().event).toBe(4);
    expect(component.query().event_series).toBe(5);
  });
});
