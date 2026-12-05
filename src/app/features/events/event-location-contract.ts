import { LocationDetails, LocationSource } from '../../core/events/events.types';
import type { EventLocationEditorValue } from './event-location-editor.component';

type LocationRecord = {
  format: 'IN_PERSON' | 'ONLINE';
  venue?: number | null;
  venue_space?: number | null;
  location_source?: LocationSource | null;
  location_details?: LocationDetails;
  venue_snapshot?: Record<string, unknown>;
  location_name?: string;
  online_platform?: string;
  online_join_url?: string;
  online_access_instructions?: string;
};

const LOCATION_DETAIL_FIELDS: readonly (keyof LocationDetails)[] = [
  'display_name', 'address_line_1', 'address_line_2', 'town', 'region', 'postcode', 'country_code',
  'latitude', 'longitude', 'directions', 'parking', 'accessibility_information',
  'arrival_instructions', 'restricted_arrival_instructions',
];

const LOCATION_SOURCES = new Set<LocationSource>([
  'ONLINE', 'REUSABLE_VENUE', 'ONE_OFF_STRUCTURED', 'LEGACY_UNSTRUCTURED',
]);

const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {};

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

function sourceOf(record: LocationRecord, snapshot: Record<string, unknown>): LocationSource | null {
  const direct = record.location_source;
  if (direct && LOCATION_SOURCES.has(direct)) return direct;
  const projected = snapshot['location_source'];
  if (typeof projected === 'string' && LOCATION_SOURCES.has(projected as LocationSource)) return projected as LocationSource;
  if (record.format === 'ONLINE') return 'ONLINE';
  if (record.venue !== null && record.venue !== undefined) return 'REUSABLE_VENUE';
  if (text(record.location_name) || text(snapshot['display_name'])) return 'LEGACY_UNSTRUCTURED';
  return null;
}

function projectedDetails(record: LocationRecord, snapshot: Record<string, unknown>, restrictedAllowed: boolean): LocationDetails {
  const details: Record<string, unknown> = {};
  const direct = asRecord(record.location_details);
  const overrides = asRecord(snapshot['overrides']);

  for (const field of LOCATION_DETAIL_FIELDS) {
    if (field in snapshot) details[field] = snapshot[field];
    if (field in overrides) details[field] = overrides[field];
    if (field in direct) details[field] = direct[field];
  }
  if (!restrictedAllowed) delete details['restricted_arrival_instructions'];
  return details as LocationDetails;
}

function directDetails(record: LocationRecord, restrictedAllowed: boolean): LocationDetails {
  const details: Record<string, unknown> = {};
  const direct = asRecord(record.location_details);
  for (const field of LOCATION_DETAIL_FIELDS) {
    if (field in direct) details[field] = direct[field];
  }
  if (!restrictedAllowed) delete details['restricted_arrival_instructions'];
  return details as LocationDetails;
}

export function locationEditorValueFromRecord(record: LocationRecord, restrictedAllowed: boolean): EventLocationEditorValue {
  const snapshot = asRecord(record.venue_snapshot);
  const source = sourceOf(record, snapshot);
  const snapshotVenue = asRecord(snapshot['venue']);
  const snapshotSpace = asRecord(snapshot['space']);
  const online = record.format === 'ONLINE' || source === 'ONLINE';
  const details = source === 'ONE_OFF_STRUCTURED' || source === 'LEGACY_UNSTRUCTURED'
    ? projectedDetails(record, snapshot, restrictedAllowed)
    : source === 'REUSABLE_VENUE'
      ? directDetails(record, restrictedAllowed)
      : {};
  const displayName = text(record.location_name) || text(details.display_name) || text(snapshot['display_name']);

  return {
    format: online ? 'ONLINE' : record.format || 'IN_PERSON',
    location_source: source,
    venue: online ? null : numberOrNull(record.venue) ?? numberOrNull(snapshotVenue['id']),
    venue_space: online ? null : numberOrNull(record.venue_space) ?? numberOrNull(snapshotSpace['id']),
    location_name: online ? '' : displayName,
    location_details: details,
    online_platform: text(record.online_platform),
    online_join_url: text(record.online_join_url),
    online_access_instructions: text(record.online_access_instructions),
  };
}

export interface EventLocationWriteFields {
  format: 'IN_PERSON' | 'ONLINE';
  location_name: string;
  location_source: LocationSource | null;
  location_details?: LocationDetails;
  venue: number | null;
  venue_space: number | null;
  online_platform: string;
  online_join_url: string;
  online_access_instructions: string;
}

/**
 * Return only fields accepted by the controlled Event/Event Series write contract.
 * Snapshots remain server-managed response data and are never returned here.
 */
export function locationWriteFields(value: EventLocationEditorValue, restrictedManageAllowed = false): EventLocationWriteFields {
  const online = value.format === 'ONLINE';
  const source = online ? 'ONLINE' : value.location_source;
  const reusable = !online && source === 'REUSABLE_VENUE';
  const details: LocationDetails = {};
  if (!online) {
    const validFields: readonly (keyof LocationDetails)[] = source === 'ONE_OFF_STRUCTURED'
      ? LOCATION_DETAIL_FIELDS
      : ['display_name', 'directions', 'parking', 'accessibility_information', 'arrival_instructions', 'restricted_arrival_instructions'];
    for (const field of validFields) {
      const detail = value.location_details?.[field];
      if (detail !== undefined && detail !== null && (field !== 'restricted_arrival_instructions' || restrictedManageAllowed)) details[field] = detail as never;
    }

    const latitude: unknown = details.latitude;
    const longitude: unknown = details.longitude;
    const normalizedLatitude = latitude === null || latitude === undefined || latitude === '' ? null : Number(latitude);
    const normalizedLongitude = longitude === null || longitude === undefined || longitude === '' ? null : Number(longitude);
    const hasLatitude = normalizedLatitude !== null && Number.isFinite(normalizedLatitude);
    const hasLongitude = normalizedLongitude !== null && Number.isFinite(normalizedLongitude);
    if (hasLatitude && hasLongitude) {
      details.latitude = normalizedLatitude;
      details.longitude = normalizedLongitude;
    } else {
      delete details.latitude;
      delete details.longitude;
    }
  }
  const locationDetails = online || source === 'ONE_OFF_STRUCTURED' || source === 'LEGACY_UNSTRUCTURED' || Object.keys(details).length > 0
    ? details
    : undefined;
  return {
    format: value.format,
    location_name: online ? '' : value.location_name.trim(),
    location_source: source,
    ...(locationDetails === undefined ? {} : { location_details: locationDetails }),
    venue: reusable ? value.venue : null,
    venue_space: reusable ? value.venue_space : null,
    online_platform: online ? value.online_platform.trim() : '',
    online_join_url: online ? value.online_join_url.trim() : '',
    online_access_instructions: online ? value.online_access_instructions.trim() : '',
  };
}
