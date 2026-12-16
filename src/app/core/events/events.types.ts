export type EventStatus = 'SCHEDULED' | 'POSTPONED' | 'COMPLETED' | 'CANCELLED';
export type EventPublicationStatus = 'UNPUBLISHED' | 'SCHEDULED' | 'PUBLISHED';
export type EventOrdering = 'name' | '-name' | 'start_at' | '-start_at' | 'updated_at' | '-updated_at';
export type EventPageSize = 25 | 50 | 100;
export type LocationSource = 'ONLINE' | 'REUSABLE_VENUE' | 'ONE_OFF_STRUCTURED' | 'LEGACY_UNSTRUCTURED';
export interface LocationDetails { display_name?: string; address_line_1?: string; address_line_2?: string; town?: string; region?: string; postcode?: string; country_code?: string; latitude?: number | null; longitude?: number | null; directions?: string; parking?: string; accessibility_information?: string; arrival_instructions?: string; restricted_arrival_instructions?: string; }
export interface LocationFreshness { record_id: number; eligible: boolean; changed: boolean; general_changed: boolean; restricted_changed: boolean | null; }
export interface LocationRefreshPreview { record_id: number; revision: string | null; candidate_revision: string; changed: boolean; general_changed?: boolean; restricted_changed: boolean | null; snapshot?: Record<string, unknown>; }

export interface EventDirectoryQuery {
  q: string;
  status: EventStatus | '';
  publication_status: EventPublicationStatus | '';
  format: EventRecord['format'] | '';
  visibility: EventRecord['visibility'] | '';
  category: number | null;
  categories?: number[];
  tags?: number[];
  series: number | null;
  from_date: string;
  to_date: string;
  ordering: EventOrdering;
  page: number;
  page_size: EventPageSize;
}

export interface PaginatedEvents { count: number; next: string | null; previous: string | null; results: EventRecord[]; }
export interface PaginatedEventSeries { count: number; next: string | null; previous: string | null; results: EventSeries[]; }

export interface EventRecord {
  id: number;
  public_id: string;
  name: string;
  short_description: string;
  description_html: string;
  slug?: string | null;
  series: number | null;
  series_occurrence_key?: string | null;
  is_customized_occurrence?: boolean;
  start_at: string;
  end_at: string | null;
  timezone: string;
  location_name?: string;
  format: 'IN_PERSON' | 'ONLINE';
  location_source?: LocationSource | null;
  location_details?: LocationDetails;
  venue_space?: number | null;
  venue_space_name?: string | null;
  venue_snapshot?: Record<string, unknown>;
  series_title?: string | null;
  category_name?: string | null;
  venue_name?: string | null;
  online_platform?: string;
  online_join_url?: string;
  online_access_instructions?: string;
  visibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY';
  status: EventStatus;
  publication_status: EventPublicationStatus;
  first_published_at?: string | null;
  publication_at?: string | null;
  is_archived: boolean;
  cancelled_at?: string | null;
  cancellation_reason?: string;
  venue: number | null;
  category?: number | null;
  tags?: number[];
  tag_names: string[];
  created_at?: string;
  updated_at?: string;
  public_promotion_enabled?: boolean;
  promotional_summary?: string;
  promotional_cover_media?: number | null;
  deletion_eligible?: boolean;
  agenda_deletion_consequences?: { agenda_id: number; publication_status: AgendaPublicationStatus; revision: number; item_count: number; will_be_removed: boolean } | null;
}

export interface EventRegistrationConfig {
  registration_method: 'NATIVE' | 'EXTERNAL' | 'NONE'; eligibility_policy: Record<string, boolean>;
  capacity: number | null; registration_open_at: string | null; registration_close_at: string | null;
  cancellation_deadline: string | null; is_paused: boolean; revision: number;
}
export interface EventAttendeeDiscoveryConfig {
  event_id: number;
  is_enabled: boolean;
  revision: number;
  updated_at: string;
}
export interface RegistrationEligibilityImpactParticipant {
  participation_id: number;
  person: { id: number; display_name: string };
  registration_method: string;
  registration_status: string;
  ticket_status: string;
  cancellation_reasons: string[];
}
export interface RegistrationEligibilityImpactPreview {
  event_id: number;
  base_revision: number;
  proposed_policy: Record<string, boolean>;
  affected_count: number;
  affected: RegistrationEligibilityImpactParticipant[];
  impact_token: string;
  expires_in: number;
}
export interface RegistrationEligibilityImpactConfirmation {
  event_id: number;
  config_revision: number;
  affected_count: number;
  cancelled_count: number;
  tickets_revoked: number;
  notifications_queued: number;
}
export interface EventTicketReference { public_id: string; status: string; effective_status?: string; is_current: boolean; effective_valid: boolean; invalidity_reasons: string[]; recorded_reason?: string | null; created_at: string; replaced_at: string | null; revoked_at: string | null; }
export interface EventNotificationHistory { notification_id: number; notification_kind: string; status: string; resource_version: number | null; ticket_reference: string | null; created_at: string; processing_started_at: string | null; provider_accepted_at: string | null; completed_at: string | null; available_at: string | null; attempts: number; max_attempts: number; failure_category: string | null; }
export interface EventParticipationActionEligibility { allowed: boolean; message: string | null; }
export interface EventParticipationRecord { id: number; event_id: number; event?: { id: number; name: string; start_at: string; status?: string }; person: { id: number; first_name: string; last_name: string; primary_email: string | null; community_profile_exists?: boolean }; status: string; registration_lifecycle: string | null; registration_method: string | null; registration_version: number; reconfirmation_version: number; reconfirmation_deadline: string | null; registered_at: string | null; ticket: EventTicketReference | null; ticket_history?: EventTicketReference[]; notification_history?: EventNotificationHistory[]; notification_history_total?: number; notification_history_truncated?: boolean; action_eligibility?: { staff_reconfirmation?: EventParticipationActionEligibility; cancellation?: { ordinary_allowed: boolean; override_available: boolean; message: string | null }; rejoin?: EventParticipationActionEligibility }; }
export interface EventParticipantsResponse { count: number; next: string | null; previous: string | null; results: EventParticipationRecord[]; summary: { total_going: number; occupied_capacity: number; capacity: number | null; remaining_capacity: number | null; pending_reconfirmations: number }; }

export type AgendaPublicationStatus = 'DRAFT' | 'PUBLISHED';
export interface AgendaSpeakerProjection { event_speaker_id: number; display_name: string; primary_role: string; }
export interface AgendaItem { id: number; title: string; description: string; start_at: string; revision: number; speakers: AgendaSpeakerProjection[]; }
export interface EventAgenda { agenda_id: number | null; event_id: number; publication_status: AgendaPublicationStatus; revision: number | null; items: AgendaItem[]; }
export interface AgendaMutationResponse { item: AgendaItem; agenda: EventAgenda; }
export interface AgendaItemWrite { title: string; description?: string; start_at: string; event_speaker_ids?: number[]; expected_agenda_revision: number | null; }
export interface AgendaItemUpdate { expected_revision: number; title?: string; description?: string; start_at?: string; event_speaker_ids?: number[]; }
export interface AgendaItemRemoval { expected_revision: number; expected_agenda_revision: number; expected_agenda_publication_status: AgendaPublicationStatus; expected_agenda_item_count: number; confirm_deletion: true; }
export interface AgendaReschedulePreview { agenda_id: number | null; agenda_revision: number | null; publication_status: AgendaPublicationStatus; original_schedule: { start_at: string; end_at: string | null; timezone: string }; proposed_schedule: { start_at: string; end_at: string; timezone: string }; items: Array<{ id: number; start_at: string }>; }

export interface EventWriteRequest {
  name: string;
  short_description?: string;
  description_html?: string;
  start_at: string;
  end_at?: string | null;
  timezone: string;
  location_name?: string;
  format?: 'IN_PERSON' | 'ONLINE';
  location_source?: LocationSource | null;
  location_details?: LocationDetails | null;
  visibility?: 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY';
  venue?: number | null;
  venue_space?: number | null;
  category?: number | null;
  tags?: number[];
  online_platform?: string;
  online_join_url?: string;
  online_access_instructions?: string;
  public_promotion_enabled?: boolean;
  promotional_summary?: string;
  promotional_cover_media?: number | null;
  expected_updated_at?: string;
}

export interface EventSeries {
  id: number;
  public_id: string;
  title: string;
  short_description: string;
  description_html: string;
  category: number | null;
  tags: number[];
  venue: number | null;
  venue_space?: number | null;
  venue_space_name?: string | null;
  location_source?: LocationSource | null;
  location_details?: LocationDetails;
  venue_snapshot?: Record<string, unknown>;
  format: 'IN_PERSON' | 'ONLINE';
  online_platform: string;
  online_join_url?: string;
  online_access_instructions?: string;
  visibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY';
  timezone: string;
  first_start_at: string;
  default_duration_minutes: number;
  recurrence_rule: string;
  generation_mode: 'FINITE' | 'ROLLING';
  generation_until: string | null;
  rolling_horizon_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type EventSeriesWriteRequest = Omit<EventSeries, 'id' | 'public_id' | 'created_at' | 'updated_at' | 'is_active' | 'venue_snapshot' | 'venue_space_name'>;

export interface EventCategory { id: number; name: string; slug: string; description: string; is_active: boolean; }
export interface EventTag { id: number; name: string; slug: string; description: string; is_active: boolean; }
export interface EventCategoryCreateRequest { name: string; slug: string; description: string; }
export interface EventTagCreateRequest { name: string; slug: string; description?: string; }
export interface EventCategoryUpdateRequest { name?: string; slug?: string; description?: string; }
export interface EventTagUpdateRequest { name?: string; slug?: string; description?: string; }
export interface EventTaxonomyMutationMeta { reason?: string; confirm?: boolean; expected_updated_at?: string | null; impact_token?: string; }
export interface EventTaxonomyImpact { taxonomy_type: 'EventCategory' | 'EventTag'; id: number; updated_at: string; impact: { event_count: number; active_event_count: number; series_count: number; active_series_count: number; impact_token: string; [key: string]: unknown }; }
export interface EventTaxonomyActivity { id: number; action: string; occurred_at: string; actor_id: number | null; provenance_source: string | null; changes: Record<string, { changed?: boolean }>; metadata: Record<string, unknown>; }
export interface Venue { id: number; name: string; address_line_1: string; address_line_2: string; town: string; postcode: string; country_code: string; directions: string; accessibility_information: string; is_active: boolean; }

export interface RecurrenceOccurrence {
  occurrence_key: string;
  start_at: string;
  end_at: string;
}

export interface PrecreationRecurrencePreview {
  occurrences: RecurrenceOccurrence[];
  total_count: number;
  returned_count: number;
  truncated: boolean;
  timezone: string;
  duration_minutes: number;
  generated_events_unpublished: boolean;
}

export interface EventMedia {
  id: number;
  public_id: string;
  event: number | null;
  series: number | null;
  purpose: 'COVER' | 'GALLERY' | 'RESOURCE';
  media_kind: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  source_type: 'UPLOAD' | 'EXTERNAL';
  external_provider: string;
  external_video_id: string;
  original_filename: string;
  mime_type: string;
  file_size: number | null;
  title: string;
  caption: string;
  alt_text: string;
  display_order: number;
  revision: number;
  access_mode: 'PUBLIC' | 'MEMBERS_ONLY' | 'REGISTERED_ATTENDEES' | 'INVITATION_ONLY' | 'STAFF_ONLY';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventMediaUpdateRequest {
  expected_revision: number;
  title?: string;
  caption?: string;
  alt_text?: string;
  access_mode?: EventMedia['access_mode'];
  display_order?: number;
  is_active?: boolean;
}

export interface PublicationSchedule {
  id: number;
  action: 'PUBLISH' | 'UNPUBLISH';
  execute_at: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  attempts: number;
  processed_at: string | null;
  last_error_code: string;
}

export interface EventActivityMediaSummary {
  title: string;
  filename: string;
  media_kind: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | '';
  purpose: 'COVER' | 'GALLERY' | 'RESOURCE' | '';
  source_type: 'UPLOAD' | 'EXTERNAL' | '';
  external_provider: 'YOUTUBE' | 'VIMEO' | '';
  access_mode: EventMedia['access_mode'] | '';
  display_order: number | null;
}
export interface EventActivity {
  id: number;
  action: string;
  entity_type?: string;
  occurred_at: string;
  actor_name: string;
  changes: Record<string, unknown>;
  operation?: string | null;
  media?: EventActivityMediaSummary | null;
  previous_media?: EventActivityMediaSummary | null;
  reason?: string | null;
  category?: EventActivityCategory;
  operation_title?: string;
  participant?: { id: number; name: string } | null;
  summary?: string | null;
  previous_values?: Record<string, unknown> | null;
  resulting_values?: Record<string, unknown> | null;
  overridden_restriction?: string | null;
  effective_cancellation_deadline?: string | null;
  capacity_reservations_released?: number | null;
  ticket_public_id?: string | null;
  override_justification?: string | null;
}

export type EventActivityCategory = 'EVENT_MANAGEMENT' | 'REGISTRATION_SETTINGS' | 'PARTICIPATION' | 'TICKET_OPERATIONS' | 'ADMINISTRATIVE_OVERRIDES';
export interface EventActivityQuery { page?: number; page_size?: 10 | 25 | 50; q?: string; category?: EventActivityCategory; }
export interface PaginatedEventActivity { count: number; next: string | null; previous: string | null; results: EventActivity[]; }
