import { Venue } from './venue.types';

export interface VenueFormValue {
  name: string; address_line_1: string; address_line_2: string; town: string; postcode: string; country_code: string;
  latitude: string; longitude: string; official_website: string; directions: string; parking: string;
  accessibility_information: string; restricted_arrival_instructions: string; internal_notes: string; maximum_capacity: number | null;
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

export function buildVenueDuplicatePayload(value: Partial<Venue>, exclude_id: number | null): Record<string, unknown> {
  return { name: value.name || '', address_line_1: value.address_line_1 || '', address_line_2: value.address_line_2 || '', town: value.town || '', postcode: value.postcode || '', exclude_id };
}

export interface SpaceFormValue { name: string; code: string; floor: string; room_number: string; maximum_capacity: number | null; description: string; accessibility_information: string; arrival_instructions: string; restricted_arrival_instructions: string; internal_notes: string; }
export function buildSpacePayload(raw: SpaceFormValue, operationsAllowed: boolean, restrictedAllowed: boolean): Record<string, unknown> {
  const value: Record<string, unknown> = { name: raw.name.trim(), code: raw.code.trim(), floor: raw.floor.trim(), room_number: raw.room_number.trim(), maximum_capacity: raw.maximum_capacity, description: raw.description, accessibility_information: raw.accessibility_information, arrival_instructions: raw.arrival_instructions };
  if (restrictedAllowed) value['restricted_arrival_instructions'] = raw.restricted_arrival_instructions;
  if (operationsAllowed) value['internal_notes'] = raw.internal_notes;
  return value;
}
