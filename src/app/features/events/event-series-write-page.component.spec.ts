import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventSeries } from '../../core/events/events.types';
import { VenueService } from '../../core/venues/venue.service';
import { ToastService } from '../../shared/ui/toast.service';
import { EventSeriesWritePageComponent } from './event-series-write-page.component';

const seriesRecord: EventSeries = {
  id: 9, public_id: 'series-public-id', title: 'Community workshops', short_description: '', description_html: '',
  category: null, tags: [], venue: null, venue_space: null, format: 'IN_PERSON', online_platform: '', online_join_url: '',
  online_access_instructions: '', visibility: 'PUBLIC', timezone: 'Europe/London', first_start_at: '2030-01-15T10:00:00Z',
  default_duration_minutes: 60, recurrence_rule: '{"frequency":"WEEKLY","interval":1}', generation_mode: 'FINITE',
  generation_until: '2030-02-15T10:00:00Z', rolling_horizon_days: 180, is_active: true, created_at: '', updated_at: '',
};

describe('EventSeriesWritePageComponent location contract', () => {
  let fixture: ComponentFixture<EventSeriesWritePageComponent>;
  let service: { createSeries: ReturnType<typeof vi.fn>; precreationRecurrencePreview: ReturnType<typeof vi.fn>; listVenues: ReturnType<typeof vi.fn>; listCategories: ReturnType<typeof vi.fn>; listTags: ReturnType<typeof vi.fn> };
  let access: { hasCapability: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = {
      createSeries: vi.fn(() => of(seriesRecord)),
      precreationRecurrencePreview: vi.fn(() => of({ occurrences: [{ occurrence_key: 'first', start_at: '2030-01-15T10:00:00+00:00', end_at: '2030-01-15T11:00:00+00:00' }], total_count: 1, returned_count: 1, truncated: false, timezone: 'Europe/London', duration_minutes: 60, generated_events_unpublished: true })),
      listVenues: vi.fn(() => of([])),
      listCategories: vi.fn(() => of([])),
      listTags: vi.fn(() => of([])),
    };
    access = { hasCapability: vi.fn(() => true), status: vi.fn(() => 'ready') };
    router = { navigate: vi.fn(() => Promise.resolve(true)) };
    await TestBed.configureTestingModule({
      imports: [EventSeriesWritePageComponent],
      providers: [
        { provide: EventsService, useValue: service },
        { provide: StaffAccessService, useValue: access },
        { provide: VenueService, useValue: { spaces: vi.fn(() => of([])) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventSeriesWritePageComponent);
    fixture.detectChanges();
  });

  function preparePage(): EventSeriesWritePageComponent {
    const page = fixture.componentInstance;
    page.form.patchValue({ title: 'New workshop series', first_start_date: '2030-01-15', first_start_time: '10:00', generation_until_date: '2030-02-15', generation_until_time: '10:00' });
    return page;
  }

  it('creates a reusable series location with controlled source/details and no snapshot', () => {
    const page = preparePage();
    page.applyLocationEditor({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    page.submit();

    const payload = service.createSeries.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7 }));
    expect(payload).not.toHaveProperty('location_details');
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('creates an online series location with online fields only', () => {
    const page = preparePage();
    page.applyLocationEditor({
      format: 'ONLINE', location_source: 'ONLINE', venue: null, venue_space: null,
      location_name: '', location_details: {}, online_platform: 'Teams', online_join_url: 'https://example.test/join', online_access_instructions: 'Use the link.',
    });
    page.submit();

    const payload = service.createSeries.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ format: 'ONLINE', location_source: 'ONLINE', location_details: {}, venue: null, venue_space: null, online_platform: 'Teams', online_join_url: 'https://example.test/join' }));
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('preserves controlled one-off details without sending a server-owned snapshot', () => {
    const page = preparePage();
    page.applyLocationEditor({
      format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null,
      location_name: 'Temporary hall', location_details: { address_line_1: '1 Market Street' },
      online_platform: '', online_join_url: '', online_access_instructions: '',
    });

    expect(page.locationEditorValue()).toEqual(expect.objectContaining({ location_source: 'ONE_OFF_STRUCTURED', location_name: 'Temporary hall' }));
    page.submit();
    const payload = service.createSeries.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(payload).toEqual(expect.objectContaining({ format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', location_details: { address_line_1: '1 Market Street' }, venue: null, venue_space: null }));
    expect(payload).not.toHaveProperty('venue_snapshot');
  });

  it('emits the created series to the shared drawer instead of navigating', () => {
    const page = preparePage();
    fixture.componentRef.setInput('drawer', true);
    let created: EventSeries | null = null;
    page.saved.subscribe(value => created = value);

    page.previewSchedule();
    expect(page.step()).toBe(2);
    expect(service.precreationRecurrencePreview).toHaveBeenCalledWith(expect.objectContaining({ frequency: 'WEEKLY', interval: 1, generation_mode: 'FINITE' }));
    page.submit();

    expect(created).toEqual(seriesRecord);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('keeps the preview and form available when creation fails', () => {
    const page = preparePage();
    fixture.componentRef.setInput('drawer', true);
    service.createSeries.mockReturnValueOnce(throwError(() => ({ status: 400, error: { detail: 'Series could not be created.' } })));

    page.previewSchedule();
    expect(page.previewReady()).toBe(true);
    page.submit();

    expect(page.saving()).toBe(false);
    expect(page.step()).toBe(2);
    expect(page.preview()).not.toBeNull();
    expect(page.error()).toContain('could not be created');
  });

  it('keeps the weekly default and pluralises the repeat interval unit', () => {
    const page = fixture.componentInstance;
    expect(page.frequencyValue()).toBe('WEEKLY');
    expect(page.frequencyUnit()).toBe('week');
    expect(page.frequencyOptions[0]).toEqual({ value: 'WEEKLY', label: 'week' });
    page.form.patchValue({ interval: 2 });
    expect(page.frequencyUnit()).toBe('weeks');
  });

  it('summarises a finite schedule using the selected end date', () => {
    const page = preparePage();
    expect(page.scheduleSummarySentence()).toBe('Repeats every week until 15 February 2030.');
  });
});
