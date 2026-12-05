import { buildSpacePayload, buildSpaceUpdatePayload, buildVenueDuplicatePayload, buildVenuePayload, buildVenueUpdatePayload } from './venue-payload';

const venue = (overrides: Partial<Parameters<typeof buildVenuePayload>[0]> = {}) => ({
  name: 'Hall', address_line_1: '1 Main Street', address_line_2: '', town: 'Milton Keynes', postcode: 'MK1 1AA', country_code: 'GB',
  latitude: '', longitude: '', official_website: '', directions: '', parking: '', accessibility_information: '', restricted_arrival_instructions: '', internal_notes: '', maximum_capacity: null, ...overrides,
});

describe('venue payload construction', () => {
  it('uses empty strings for optional non-nullable Venue text and null for empty numeric fields', () => {
    expect(buildVenuePayload(venue(), false, false)).toMatchObject({ address_line_2: '', directions: '', official_website: '', latitude: null, longitude: null });
    expect(buildVenuePayload(venue(), false, false)).not.toHaveProperty('maximum_capacity');
  });
  it('submits the explicit United Kingdom ISO code used by the creation drawer', () => {
    expect(buildVenuePayload(venue({ country_code: 'gb' }), false, false).country_code).toBe('GB');
  });
  it('preserves explicit clearing and omits unauthorized protected fields', () => {
    const value = buildVenuePayload(venue({ directions: '', parking: '', internal_notes: '', restricted_arrival_instructions: '' }), false, false);
    expect(value.directions).toBe(''); expect(value).not.toHaveProperty('parking'); expect(value).not.toHaveProperty('internal_notes'); expect(value).not.toHaveProperty('restricted_arrival_instructions');
  });
  it('omits capacity when the operator cannot manage operational fields', () => {
    const value = buildVenuePayload(venue({ maximum_capacity: 250 }), false, false, false);
    expect(value).not.toHaveProperty('maximum_capacity');
  });
  it('sends only changed Venue fields while preserving explicit clears', () => {
    const baseline = venue({ directions: 'Use the south entrance', parking: 'Staff parking', maximum_capacity: 250 });
    expect(buildVenueUpdatePayload(venue({ directions: '', parking: '', maximum_capacity: 250 }), baseline, true, false)).toEqual({ directions: '', parking: '' });
    expect(buildVenueUpdatePayload(baseline, baseline, true, false)).toEqual({});
  });
  it('keeps capability-filtered Venue fields out of a diff', () => {
    const baseline = venue({ parking: 'Staff parking', restricted_arrival_instructions: 'Call reception' });
    expect(buildVenueUpdatePayload(venue({ ...baseline, parking: '', restricted_arrival_instructions: '' }), baseline, false, false)).toEqual({});
  });
  it('limits duplicate detection to its supported fields', () => {
    expect(buildVenueDuplicatePayload(buildVenuePayload(venue(), true, true), null)).toEqual({ name: 'Hall', address_line_1: '1 Main Street', address_line_2: '', town: 'Milton Keynes', postcode: 'MK1 1AA', exclude_id: null });
  });
  it('keeps Space optional text non-null and omits protected values without capability', () => {
    const value = buildSpacePayload({ name: 'Room', code: '', floor: '', room_number: '', maximum_capacity: null, description: '', accessibility_information: '', arrival_instructions: '', restricted_arrival_instructions: 'private', internal_notes: 'internal' }, false, false);
    expect(value).toMatchObject({ code: '', description: '', maximum_capacity: null }); expect(value).not.toHaveProperty('restricted_arrival_instructions'); expect(value).not.toHaveProperty('internal_notes');
  });
  it('preserves supported optional Space creation fields and nullable capacity semantics', () => {
    const value = buildSpacePayload({ name: 'Meeting room', code: '', floor: 'Ground floor', room_number: '', maximum_capacity: null, description: 'Flexible room', accessibility_information: '', arrival_instructions: '', restricted_arrival_instructions: '', internal_notes: '' }, false, false);
    expect(value).toMatchObject({ name: 'Meeting room', floor: 'Ground floor', description: 'Flexible room', maximum_capacity: null });
  });
  it('sends only changed Space fields and preserves explicit clears', () => {
    const baseline = { name: 'Meeting room', code: 'MR-1', floor: 'Ground floor', room_number: '1', maximum_capacity: 20, description: 'Flexible room', accessibility_information: 'Step-free', arrival_instructions: 'Ask reception', restricted_arrival_instructions: 'Call ahead', internal_notes: 'Staff note' };
    expect(buildSpaceUpdatePayload({ ...baseline, description: '', internal_notes: '' }, baseline, true, false)).toEqual({ description: '', internal_notes: '' });
    expect(buildSpaceUpdatePayload(baseline, baseline, true, true)).toEqual({});
  });
});
