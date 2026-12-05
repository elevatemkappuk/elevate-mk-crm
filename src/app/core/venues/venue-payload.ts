import { Venue, VenueSpace } from './venue.types';

export interface VenueFormValue {
  name: string; address_line_1: string; address_line_2: string; town: string; postcode: string; country_code: string;
  latitude: string; longitude: string; official_website: string; directions: string; parking: string;
  accessibility_information: string; restricted_arrival_instructions: string; internal_notes: string; maximum_capacity: number | null;
}

type VenueEditableRecord = Pick<Venue, keyof VenueFormValue>;

const VENUE_PAYLOAD_FIELDS = [
  'name', 'address_line_1', 'address_line_2', 'town', 'postcode', 'country_code',
  'latitude', 'longitude', 'official_website', 'directions', 'parking',
  'accessibility_information', 'restricted_arrival_instructions', 'internal_notes', 'maximum_capacity',
] as const satisfies readonly (keyof Venue)[];

export function venueFormValueFromRecord(value: VenueEditableRecord): VenueFormValue {
  return {
    name: value.name ?? '', address_line_1: value.address_line_1 ?? '', address_line_2: value.address_line_2 ?? '',
    town: value.town ?? '', postcode: value.postcode ?? '', country_code: value.country_code ?? '',
    latitude: value.latitude ?? '', longitude: value.longitude ?? '', official_website: value.official_website ?? '',
    directions: value.directions ?? '', parking: value.parking ?? '', accessibility_information: value.accessibility_information ?? '',
    restricted_arrival_instructions: value.restricted_arrival_instructions ?? '', internal_notes: value.internal_notes ?? '',
    maximum_capacity: value.maximum_capacity ?? null,
  };
}

export function buildVenuePayload(raw: VenueFormValue, operationsAllowed: boolean, restrictedAllowed: boolean, capacityAllowed = operationsAllowed): Partial<Venue> {
  const latitude = raw.latitude.trim();
  const longitude = raw.longitude.trim();
  const value: Partial<Venue> = {
    name: raw.name.trim(), address_line_1: raw.address_line_1.trim(), address_line_2: raw.address_line_2.trim(),
    town: raw.town.trim(), postcode: raw.postcode.trim(), country_code: raw.country_code.trim().toUpperCase(),
    latitude: latitude || null, longitude: longitude || null, official_website: raw.official_website.trim(),
    directions: raw.directions,
  };
  if (capacityAllowed) value.maximum_capacity = raw.maximum_capacity;
  if (operationsAllowed) Object.assign(value, { parking: raw.parking, accessibility_information: raw.accessibility_information, internal_notes: raw.internal_notes });
  if (restrictedAllowed) value.restricted_arrival_instructions = raw.restricted_arrival_instructions;
  return value;
}

export function buildVenueUpdatePayload(raw: VenueFormValue, baseline: VenueFormValue, operationsAllowed: boolean, restrictedAllowed: boolean, capacityAllowed = operationsAllowed): Partial<Venue> {
  return changedPayload(buildVenuePayload(raw, operationsAllowed, restrictedAllowed, capacityAllowed), buildVenuePayload(baseline, operationsAllowed, restrictedAllowed, capacityAllowed), VENUE_PAYLOAD_FIELDS);
}

export function buildVenueDuplicatePayload(value: Partial<Venue>, exclude_id: number | null): Record<string, unknown> {
  return { name: value.name || '', address_line_1: value.address_line_1 || '', address_line_2: value.address_line_2 || '', town: value.town || '', postcode: value.postcode || '', exclude_id };
}

export interface SpaceFormValue { name: string; code: string; floor: string; room_number: string; maximum_capacity: number | null; description: string; accessibility_information: string; arrival_instructions: string; restricted_arrival_instructions: string; internal_notes: string; }

type SpaceEditableRecord = Pick<VenueSpace, keyof SpaceFormValue>;
const SPACE_PAYLOAD_FIELDS = [
  'name', 'code', 'floor', 'room_number', 'maximum_capacity', 'description', 'accessibility_information',
  'arrival_instructions', 'restricted_arrival_instructions', 'internal_notes',
] as const satisfies readonly (keyof VenueSpace)[];

export function spaceFormValueFromRecord(value: SpaceEditableRecord): SpaceFormValue {
  return {
    name: value.name ?? '', code: value.code ?? '', floor: value.floor ?? '', room_number: value.room_number ?? '',
    maximum_capacity: value.maximum_capacity ?? null, description: value.description ?? '',
    accessibility_information: value.accessibility_information ?? '', arrival_instructions: value.arrival_instructions ?? '',
    restricted_arrival_instructions: value.restricted_arrival_instructions ?? '', internal_notes: value.internal_notes ?? '',
  };
}

export function buildSpacePayload(raw: SpaceFormValue, operationsAllowed: boolean, restrictedAllowed: boolean): Record<string, unknown> {
  const value: Record<string, unknown> = { name: raw.name.trim(), code: raw.code.trim(), floor: raw.floor.trim(), room_number: raw.room_number.trim(), maximum_capacity: raw.maximum_capacity, description: raw.description };
  if (operationsAllowed) Object.assign(value, { accessibility_information: raw.accessibility_information, arrival_instructions: raw.arrival_instructions, internal_notes: raw.internal_notes });
  if (restrictedAllowed) value['restricted_arrival_instructions'] = raw.restricted_arrival_instructions;
  return value;
}

export function buildSpaceUpdatePayload(raw: SpaceFormValue, baseline: SpaceFormValue, operationsAllowed: boolean, restrictedAllowed: boolean): Partial<VenueSpace> {
  return changedPayload(buildSpacePayload(raw, operationsAllowed, restrictedAllowed), buildSpacePayload(baseline, operationsAllowed, restrictedAllowed), SPACE_PAYLOAD_FIELDS) as Partial<VenueSpace>;
}

function changedPayload<T extends object>(current: T, baseline: T, fields: readonly (keyof T)[]): Partial<T> {
  const changed: Partial<T> = {};
  fields.forEach(field => {
    if (current[field] !== baseline[field]) Object.assign(changed, { [field]: current[field] });
  });
  return changed;
}
