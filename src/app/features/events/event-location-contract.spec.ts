import { locationEditorValueFromRecord, locationWriteFields } from './event-location-contract';

describe('event location contract projections', () => {
  it('rehydrates reusable venue and space identifiers from direct fields or a projected snapshot', () => {
    const value = locationEditorValueFromRecord({
      format: 'IN_PERSON',
      venue: null,
      venue_space: null,
      location_source: 'REUSABLE_VENUE',
      venue_snapshot: { venue: { id: 12, name: 'Civic Hall' }, space: { id: 7, name: 'Main room' } },
    }, true);

    expect(value).toEqual(expect.objectContaining({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
    }));
  });

  it('projects one-off structured details and removes restricted fields when capability is absent', () => {
    const record = {
      format: 'IN_PERSON' as const,
      location_source: 'ONE_OFF_STRUCTURED' as const,
      venue: null,
      venue_space: null,
      venue_snapshot: {
        location_source: 'ONE_OFF_STRUCTURED',
        display_name: 'Temporary hall',
        address_line_1: '1 Market Street',
        country_code: 'GB',
        overrides: { restricted_arrival_instructions: 'Use the staff entrance.' },
      },
    };

    const restricted = locationEditorValueFromRecord(record, false);
    expect(restricted.location_name).toBe('Temporary hall');
    expect(restricted.location_details).toEqual(expect.objectContaining({ address_line_1: '1 Market Street', country_code: 'GB' }));
    expect(restricted.location_details).not.toHaveProperty('restricted_arrival_instructions');

    const authorized = locationEditorValueFromRecord(record, true);
    expect(authorized.location_details).toHaveProperty('restricted_arrival_instructions', 'Use the staff entrance.');
  });

  it('rehydrates legacy free-text locations without inventing a reusable venue', () => {
    const value = locationEditorValueFromRecord({
      format: 'IN_PERSON',
      location_name: 'Historic community hall',
      venue: null,
      venue_space: null,
    }, true);

    expect(value).toEqual(expect.objectContaining({
      format: 'IN_PERSON', location_source: 'LEGACY_UNSTRUCTURED', location_name: 'Historic community hall', venue: null, venue_space: null,
    }));
  });

  it('rehydrates online details and clears incompatible physical state', () => {
    const value = locationEditorValueFromRecord({
      format: 'ONLINE',
      location_source: 'ONLINE',
      venue: 12,
      venue_space: 7,
      online_platform: 'Teams',
      online_join_url: 'https://example.test/join',
      online_access_instructions: 'Use the event link.',
    }, true);

    expect(value).toEqual(expect.objectContaining({
      format: 'ONLINE', location_source: 'ONLINE', venue: null, venue_space: null,
      online_platform: 'Teams', online_join_url: 'https://example.test/join',
    }));
    expect(locationWriteFields(value)).toEqual(expect.objectContaining({
      format: 'ONLINE', venue: null, venue_space: null, online_platform: 'Teams', online_join_url: 'https://example.test/join',
    }));
  });

  it('creates a controlled one-off write projection and excludes only the server-managed snapshot', () => {
    const fields = locationWriteFields({
      format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null,
      location_name: 'Temporary hall', location_details: { address_line_1: '1 Market Street', country_code: 'GB' },
      online_platform: 'Teams', online_join_url: 'https://example.test/join', online_access_instructions: 'Join online',
    });

    expect(fields).toEqual({
      format: 'IN_PERSON', location_name: 'Temporary hall', location_source: 'ONE_OFF_STRUCTURED',
      location_details: { address_line_1: '1 Market Street', country_code: 'GB' }, venue: null, venue_space: null,
      online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    expect(fields).not.toHaveProperty('venue_snapshot');
  });

  it('omits empty reusable details so unrelated edits preserve server-side overrides', () => {
    const fields = locationWriteFields({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: {}, online_platform: '', online_join_url: '', online_access_instructions: '',
    });

    expect(fields.location_source).toBe('REUSABLE_VENUE');
    expect(fields).not.toHaveProperty('location_details');
  });

  it('keeps explicit reusable override details while preserving the reusable source', () => {
    const fields = locationWriteFields({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_name: 'Main room', location_details: { directions: 'Use the east entrance.' }, online_platform: '', online_join_url: '', online_access_instructions: '',
    });

    expect(fields).toEqual(expect.objectContaining({ location_source: 'REUSABLE_VENUE', location_details: { directions: 'Use the east entrance.' } }));
  });

  it('rehydrates explicit reusable override details without importing venue snapshot address data', () => {
    const value = locationEditorValueFromRecord({
      format: 'IN_PERSON', location_source: 'REUSABLE_VENUE', venue: 12, venue_space: 7,
      location_details: { directions: 'Use the east entrance.', restricted_arrival_instructions: 'Staff entrance.' },
      venue_snapshot: { address_line_1: '1 Market Street', town: 'Milton Keynes', overrides: { parking: 'Rear car park.' } },
    }, false);

    expect(value.location_details).toEqual({ directions: 'Use the east entrance.' });
    expect(value.location_details).not.toHaveProperty('address_line_1');
    expect(value.location_details).not.toHaveProperty('parking');
  });

  it('normalizes coordinates as a finite pair and drops empty or partial values', () => {
    const paired = locationWriteFields({
      format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null,
      location_name: 'Temporary hall', location_details: { latitude: '51.5' as never, longitude: '-0.12' as never },
      online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    expect(paired.location_details).toEqual({ latitude: 51.5, longitude: -0.12 });

    const partial = locationWriteFields({
      format: 'IN_PERSON', location_source: 'ONE_OFF_STRUCTURED', venue: null, venue_space: null,
      location_name: 'Temporary hall', location_details: { latitude: '' as never, longitude: -0.12 },
      online_platform: '', online_join_url: '', online_access_instructions: '',
    });
    expect(partial.location_details).toEqual({});
  });

  it('strips restricted location details unless restricted-location management is granted', () => {
    const value = {
      format: 'IN_PERSON' as const, location_source: 'ONE_OFF_STRUCTURED' as const, venue: null, venue_space: null,
      location_name: 'Temporary hall', location_details: { arrival_instructions: 'Arrive at reception.', restricted_arrival_instructions: 'Use the staff entrance.' },
      online_platform: '', online_join_url: '', online_access_instructions: '',
    };

    expect(locationWriteFields(value).location_details).toEqual({ arrival_instructions: 'Arrive at reception.' });
    expect(locationWriteFields(value, true).location_details).toEqual(value.location_details);
  });
});
