import { EventRecord, EventSeries } from '../../core/events/events.types';
import { eventDuration, hasSavedLocation, overviewAddress, overviewAddressLines, overviewLocationName, overviewSpaceName, overviewVenueName, recurrenceDescription } from './event-overview-presentation';

describe('event overview presentation', () => {
  const event = (overrides: Partial<EventRecord> = {}): EventRecord => ({
    id: 5, public_id: 'event-5', name: 'Event', short_description: '', description_html: '', series: null,
    start_at: '2026-12-02T18:57:00Z', end_at: '2026-12-02T22:01:00Z', timezone: 'Europe/London', format: 'IN_PERSON',
    location_source: 'REUSABLE_VENUE', location_name: '', location_details: {}, venue: 1, venue_space: 2,
    venue_space_name: 'Main Hall', venue_name: 'Civic Hall', venue_snapshot: {
      venue: { id: 1, name: 'Civic Hall' }, space: { id: 2, name: 'Main Hall' }, address_line_1: '1 Market Street',
      town: 'Milton Keynes', postcode: 'MK1 1AA', country_code: 'GB', arrival_instructions: 'Use the main entrance.',
    }, visibility: 'PUBLIC', status: 'SCHEDULED', publication_status: 'PUBLISHED', is_archived: false, tag_names: [], ...overrides,
  });

  it('presents the persisted snapshot without replacing it with live venue data', () => {
    const value = event({ venue_name: 'Current venue name' });
    expect(overviewVenueName(value)).toBe('Current venue name');
    expect(overviewSpaceName(value)).toBe('Main Hall');
    expect(overviewAddress(value)).toContain('1 Market Street');
    expect(overviewAddressLines(value)).toEqual(['1 Market Street', 'Milton Keynes, MK1 1AA', 'United Kingdom']);
  });

  it('supports one-off display names and missing schedule ends', () => {
    const value = event({ location_source: 'ONE_OFF_STRUCTURED', location_name: 'Temporary room', venue: null, venue_space: null, end_at: null, venue_snapshot: {}, location_details: { display_name: 'Temporary room', address_line_1: '2 High Street' } });
    expect(overviewLocationName(value)).toBe('Temporary room');
    expect(eventDuration(value.start_at, value.end_at)).toBe('');
    expect(overviewAddress(value)).toContain('2 High Street');
  });

  it('distinguishes saved locations from a locationless record', () => {
    expect(hasSavedLocation(event())).toBe(true);
    expect(hasSavedLocation(event({ location_source: null, venue: null, venue_space: null, venue_name: null, venue_space_name: null, venue_snapshot: {}, location_details: {}, location_name: '' }))).toBe(false);
  });

  it('describes supported Event Series recurrence information', () => {
    const series = { recurrence_rule: JSON.stringify({ frequency: 'WEEKLY', interval: 2, byweekday: ['MO', 'WE'] }) } as EventSeries;
    expect(recurrenceDescription(series)).toBe('Every 2 weeks on Monday, Wednesday');
  });
});
