export type PersonRecordState = 'active' | 'archived' | 'all';
export type NoteRecordState = 'active' | 'archived' | 'all';

export type PeopleOrdering =
  | 'name'
  | '-name'
  | 'first_name'
  | '-first_name'
  | 'last_name'
  | '-last_name'
  | 'created_at'
  | '-created_at'
  | 'updated_at'
  | '-updated_at'
  | 'membership_joined_at'
  | '-membership_joined_at';

export type PeoplePageSize = 25 | 50 | 100;
export type PersonRecordType = 'COMMUNITY' | 'STAFF' | 'TECHNICAL';

export interface PersonListItem {
  id: number;
  /** Backend classification; read-only in ordinary CRM editing. */
  record_type?: PersonRecordType;
  first_name: string;
  last_name: string;
  primary_email: string | null;
  mobile: string;
  location: string;
  age_range: string;
  gender: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  community_profile_exists?: boolean;
  privacy?: PersonPrivacyIndicators;
}

export interface PersonPrivacyIndicators {
  contact_restricted: boolean;
  demographic_restricted: boolean;
}

export interface PersonDirectoryItem extends PersonListItem {
  job_title: string | null;
  relationship: PersonRelationship['type'];
  community_account_status: CommunityAccountStatus;
  community_profile_exists?: boolean;
  registration_eligibility?: {
    allowed: boolean;
    lifecycle: string | null;
    message: string | null;
  };
}

export interface PersonRelationship {
  type: 'CONTACT' | 'ACTIVE_MEMBER' | 'FORMER_MEMBER';
  label: 'Contact' | 'Active Member' | 'Former Member';
}

export type CommunityAccountStatus = 'ACTIVE' | 'SETUP_PENDING' | 'NOT_SET_UP' | 'ACCESS_UNAVAILABLE';
export type CommunityInvitationDeliveryStatus = 'SENT' | 'NOT_SENT' | 'DELIVERY_UNCERTAIN' | 'FAILED';

export interface CommunityAccount {
  status: CommunityAccountStatus;
  account_email: string | null;
  setup_email: string | null;
  account_created_at: string | null;
  last_login_at: string | null;
  invitation_sent_at: string | null;
  invitation_expires_at: string | null;
  invitation_delivery_status: CommunityInvitationDeliveryStatus | null;
}

export interface PersonMembership {
  id: number;
  status: 'ACTIVE' | 'FORMER';
  joined_at: string;
  ended_at: string | null;
  membership_source: 'WEBSITE_FORM' | 'MEMBERSHIP_FORM' | 'STAFF' | 'COMMUNITY_PLATFORM' | 'OTHER';
  created_at: string;
  updated_at: string;
}

export interface Industry {
  id: number;
  name: string;
  slug: string;
}

export interface SkillSummary {
  id: number;
  name: string;
  slug: string;
}

export interface InterestSummary {
  id: number;
  name: string;
  slug: string;
}

export interface TagSummary {
  id: number;
  name: string;
  slug: string;
}

export type MarketingPreferenceState = 'UNKNOWN' | 'OPTED_IN' | 'OPTED_OUT';
export type MarketingPreferenceSource =
  | 'MEMBERSHIP_FORM'
  | 'WEBSITE_SIGNUP'
  | 'STAFF_RECORDED'
  | 'HISTORICAL_IMPORT'
  | 'MAILCHIMP'
  | 'BREVO'
  | 'COMMUNITY_JOIN'
  | 'OTHER';

export interface MarketingPreference {
  channel: 'EMAIL';
  state: MarketingPreferenceState;
  source: MarketingPreferenceSource | null;
  recorded_at: string | null;
  recorded_by_id: number | null;
}

export interface MarketingPreferenceMutationRequest {
  state: Exclude<MarketingPreferenceState, 'UNKNOWN'>;
}

export interface MarketingPreferenceWriteResponse {
  preference: MarketingPreference;
  changed: boolean;
}

export type BrevoIntegrationStatus =
  | 'CONNECTED'
  | 'RESTRICTED'
  | 'CONTACT_MISSING'
  | 'IDENTITY_CONFLICT'
  | 'NOT_CONNECTED'
  | 'UNKNOWN';

export interface PersonBrevoIntegration {
  provider: 'BREVO';
  marketing_preference: MarketingPreference;
  integration: {
    status: BrevoIntegrationStatus;
    reason_code: string | null;
    title: string;
    explanation: string;
    can_reconcile: boolean;
    provider_profile_url: string | null;
  };
}

export interface InternalNoteUserSummary {
  id: number;
  email: string;
}

export interface InternalNote {
  id: number;
  body: string;
  created_by: InternalNoteUserSummary;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  archived_by: InternalNoteUserSummary | null;
  archive_reason: string;
}

export interface PersonAuditActor {
  id: number;
  email: string;
  display_name?: string | null;
  full_name?: string | null;
  contact_restricted?: boolean;
}

export type PersonAuditChangeValue = string | number | boolean | null;

export interface PersonAuditFieldChange {
  from?: PersonAuditChangeValue;
  to?: PersonAuditChangeValue;
  changed?: boolean;
}

export interface PersonAuditHistoryEvent {
  id: number;
  action: string;
  description: string;
  actor: PersonAuditActor | null;
  occurred_at: string;
  entity_type: string;
  changes: Record<string, PersonAuditFieldChange | unknown>;
}

export type ProfessionalProfileCareerStage =
  | 'STUDENT'
  | 'EARLY_CAREER'
  | 'MID_CAREER'
  | 'SENIOR'
  | 'LEADERSHIP'
  | 'FOUNDER_BUSINESS_OWNER'
  | 'OTHER';

export interface ProfessionalProfile {
  id: number;
  job_title: string;
  company: string;
  industry: Industry | null;
  career_stage: ProfessionalProfileCareerStage | '' | null;
  linkedin_url: string;
  created_at: string;
  updated_at: string;
}

export interface ProfessionalProfileWriteRequest {
  job_title: string;
  company: string;
  industry: number | null;
  career_stage: ProfessionalProfileCareerStage | '' | null;
  linkedin_url: string;
}

export interface MakeMembershipRequest {
  joined_at: string;
  membership_source: 'STAFF';
}

export interface PersonWriteFields {
  first_name: string;
  last_name: string;
  primary_email?: string | null;
  mobile?: string;
  location?: string;
  age_range?: AgeRange | '';
  gender?: Gender | '';
}

export interface CreateContactRequest extends PersonWriteFields {}

export interface CreateMemberRequest extends PersonWriteFields {
  joined_at: string;
  membership_source: 'STAFF';
}

export type IdentityCollisionType = 'MOBILE_COLLISION' | 'EMAIL_COLLISION' | 'EMAIL_AND_MOBILE_COLLISION';

export interface ReviewedIdentityCollision {
  collision: IdentityCollisionType;
  person_ids: number[];
}

export interface IdentityOverrideRequest {
  confirm_identity_override: true;
  reviewed_collision: ReviewedIdentityCollision;
}

export interface UpdatePersonRequest extends Partial<PersonWriteFields> {
  allow_duplicate_mobile?: true;
}

export interface PersonClassificationCorrectionRequest {
  record_type: PersonRecordType;
  reason: string;
}

export interface DuplicatePersonMatch {
  id: number;
  first_name: string;
  last_name: string;
  primary_email: string | null;
  mobile: string;
  archived_at: string | null;
}

export interface IdentityCollisionConflict {
  detail: string;
  code: 'IDENTITY_COLLISION' | 'IDENTITY_COLLISION_STALE';
  severity?: 'BLOCKING' | 'WARNING';
  match_reasons?: ('EMAIL' | 'MOBILE')[];
  collision: ReviewedIdentityCollision;
  candidates: DuplicatePersonMatch[];
}

export interface MobileDuplicatePersonConflict {
  detail: string;
  code: 'duplicate_person';
  severity: 'WARNING';
  match_reasons: ['MOBILE'];
  matches: DuplicatePersonMatch[];
}

export type DuplicatePersonConflict = IdentityCollisionConflict | MobileDuplicatePersonConflict;
export type PersonIdentityConflict = DuplicatePersonConflict;

export interface DuplicateMobileOverrideRequest {
  allow_duplicate_mobile: true;
}

export interface EndMembershipRequest {
  ended_at: string;
}

export interface AssignSkillRequest {
  skill: number;
}

export interface AssignInterestRequest {
  interest: number;
}

export interface AssignTagRequest {
  tag: number;
}

export interface NotesListQuery {
  page: number;
  page_size: 25 | 50 | 100;
  record_state: NoteRecordState;
}

export interface CreateInternalNoteRequest {
  body: string;
}

export interface UpdateInternalNoteRequest {
  body: string;
}

export interface ArchiveInternalNoteRequest {
  archive_reason: string;
}

export interface PersonOverview {
  person: PersonListItem;
  relationship: PersonRelationship;
  membership: PersonMembership | null;
  professional_profile: ProfessionalProfile | null;
  skills: SkillSummary[];
  interests: InterestSummary[];
  tags: TagSummary[];
  marketing_preference: MarketingPreference;
  community_account: CommunityAccount;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type AttendanceRestrictionStatus = 'active' | 'removed' | 'all';
export interface AttendanceRestrictionActor { id: number; email: string; name: string; }
export interface AttendanceRestriction {
  id: number;
  person_id: number;
  event_id: number | null;
  event_name: string | null;
  active: boolean;
  reason: string;
  imposed_by: AttendanceRestrictionActor | null;
  imposed_at: string;
  removal_reason: string | null;
  removed_by: AttendanceRestrictionActor | null;
  removed_at: string | null;
}

export type PersonRelationshipFilter = 'CONTACT' | 'ACTIVE_MEMBER' | 'FORMER_MEMBER';

export interface PeopleDirectoryQuery {
  q: string;
  relationship: PersonRelationshipFilter[];
  location: string[];
  industry: number[];
  career_stage: ProfessionalProfileCareerStage[];
  interest: number[];
  skill: number[];
  tag: number[];
  record_type?: PersonRecordType[];
  record_state: PersonRecordState;
  ordering: PeopleOrdering;
  page: number;
  page_size: PeoplePageSize;
}

// Kept as an alias while existing People callers migrate to the canonical name.
export type PeopleListQueryState = PeopleDirectoryQuery;

export type PaginatedPersonAuditHistoryResponse = PaginatedResponse<PersonAuditHistoryEvent>;
import { AgeRange, Gender } from './person-demographics';
