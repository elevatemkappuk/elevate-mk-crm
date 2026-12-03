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
  | 'EVENTS_VENUE_MANAGE'
  | 'EVENTS_ONLINE_ACCESS_READ'
  | 'EVENTS_TAXONOMY_MANAGE'
  | 'EVENTS_PUBLISH'
  | 'EVENTS_CANCEL'
  | 'EVENTS_ARCHIVE'
  | 'EVENTS_RESTORE'
  | 'EVENTS_DELETE';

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
