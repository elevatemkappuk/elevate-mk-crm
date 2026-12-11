export type StaffCapabilityCode =
  | 'STAFF_CAPABILITY_ADMIN'
  | 'PRIVACY_AUDIT_READ'
  | 'LEGAL_HOLD_ADMIN'
  | 'PERSON_CONTACT_READ'
  | 'PERSON_DEMOGRAPHIC_READ'
  | 'PERSON_EXPORT'
  | 'EVENTS_READ'
  | 'EVENTS_CREATE'
  | 'EVENTS_EDIT'
  | 'EVENTS_SERIES_MANAGE'
  | 'EVENTS_MEDIA_MANAGE'
  | 'EVENTS_CONSUMER_CONTENT_MANAGE'
  | 'EVENTS_VENUE_MANAGE'
  | 'EVENTS_VENUE_OPERATIONS_READ'
  | 'EVENTS_VENUE_OPERATIONS_MANAGE'
  | 'EVENTS_VENUE_CONTACT_READ'
  | 'EVENTS_VENUE_CONTACT_MANAGE'
  | 'EVENTS_LOCATION_RESTRICTED_READ'
  | 'EVENTS_LOCATION_RESTRICTED_MANAGE'
  | 'EVENTS_LOCATION_SNAPSHOT_REFRESH'
  | 'EVENTS_VENUE_ARCHIVE'
  | 'EVENTS_VENUE_RESTORE'
  | 'EVENTS_ONLINE_ACCESS_READ'
  | 'EVENTS_TAXONOMY_MANAGE'
  | 'EVENTS_CATEGORY_MANAGE'
  | 'EVENTS_TAG_MANAGE'
  | 'EVENTS_PUBLISH'
  | 'EVENTS_CANCEL'
  | 'EVENTS_ARCHIVE'
  | 'EVENTS_RESTORE'
  | 'EVENTS_DELETE'
  | 'EVENTS_FACILITY_CATALOGUE_MANAGE'
  | 'EVENTS_LAYOUT_CATALOGUE_MANAGE'
  | 'EVENTS_PARTICIPATION_READ'
  | 'EVENTS_PARTICIPATION_MANAGE'
  | 'EVENTS_TICKET_RESEND'
  | 'EVENTS_TICKET_REPLACE'
  | 'EVENTS_PARTICIPATION_OVERRIDE'
  | 'SPEAKER_PRIVACY_MANAGE';

export interface StaffAccessProjection {
  readonly capability_codes: readonly StaffCapabilityCode[];
  readonly policy_version: number;
}

export type StaffAccessStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unauthenticated'
  | 'forbidden'
  | 'error';

export interface StaffAccessState {
  readonly status: StaffAccessStatus;
  readonly projection: StaffAccessProjection | null;
  readonly error: string | null;
}
