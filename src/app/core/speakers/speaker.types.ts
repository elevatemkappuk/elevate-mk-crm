export type SpeakerLifecycle = 'active' | 'archived' | 'all';
export type SpeakerPrivacy = 'restricted' | 'unrestricted' | 'all';
export type SpeakerOrdering = 'name' | '-name' | 'created' | '-created';
export type SpeakerPageSize = 25 | 50 | 100;

export interface SpeakerOption { id: number; name: string; }
export interface SpeakerPhotograph { id: number; mime_type: string; file_size: number; width: number; height: number; revision: number; updated_at: string; preview_url: string; }
export interface Speaker { id: number; first_name: string; last_name: string; professional_headline: string; job_title: string; company_or_organisation: string; industry: SpeakerOption | null; areas_of_expertise: SpeakerOption[]; biography: string; linkedin_url: string; website_url: string; is_archived: boolean; privacy_restricted: boolean; consumer_visibility_enabled?: boolean; revision: number; event_assignment_count: number; event_series_assignment_count: number; photograph: SpeakerPhotograph | null; }
export interface PaginatedSpeakers { count: number; next: string | null; previous: string | null; results: Speaker[]; }
export interface SpeakerDirectoryQuery { q: string; lifecycle: SpeakerLifecycle; privacy: SpeakerPrivacy; industry: number | ''; skill: number | ''; event: number | ''; event_series: number | ''; ordering: SpeakerOrdering; page: number; page_size: SpeakerPageSize; }
export interface SpeakerCreateRequest { first_name: string; last_name: string; professional_headline?: string; job_title?: string; company_or_organisation?: string; industry?: number | null; areas_of_expertise?: number[]; biography?: string; linkedin_url?: string; website_url?: string; confirm_distinct?: boolean; duplicate_confirmation?: string; }
export interface SpeakerDuplicateCandidate { id: number; first_name: string; last_name: string; company_or_organisation: string; job_title: string; is_archived: boolean; match_basis: string[]; }
export interface SpeakerDuplicateReview { code: 'DUPLICATE_REVIEW_REQUIRED'; detail: string; candidates: SpeakerDuplicateCandidate[]; confirmation_token: string; }
export interface SpeakerAssignment { id: number; assignment_type: 'EVENT' | 'EVENT_SERIES'; parent_id: number; parent_name: string; primary_role: string; revision: number; active: boolean; removed_at: string | null; start_at: string | null; end_at?: string | null; timezone?: string | null; status: string | null; publication_status?: string | null; }
export type SpeakerRole = 'KEYNOTE' | 'HOST' | 'MC' | 'GUEST' | 'SPEAKER' | 'MODERATOR' | 'PANELLIST' | 'WORKSHOP_LEADER' | 'FACILITATOR' | 'INTERVIEWER' | 'INTERVIEWEE';
export interface ParentSpeakerAssignment { id: number; assignment_type: 'EVENT' | 'EVENT_SERIES'; parent_id: number; parent_name: string; speaker: Speaker; primary_role: SpeakerRole; revision: number; active: boolean; removed_at: string | null; created_at: string; updated_at: string; }
export interface SpeakerAssignmentCreateRequest { primary_role: SpeakerRole; speaker_id?: number; speaker?: SpeakerCreateRequest; }
export interface SpeakerActivity { id: number; action: string; actor: { id: number; email: string | null; display_name?: string | null; full_name?: string | null; contact_restricted: boolean } | null; occurred_at: string; changes: Record<string, { changed: boolean }>; metadata: { operation?: string; outcome?: string; reason_provided?: boolean; fields?: string[] }; }
export interface SpeakerPrivacyActivity { id: number; action: string; entity_type: string; entity_id: string | null; actor: { id: number; email: string | null; display_name?: string | null; full_name?: string | null; contact_restricted: boolean } | null; occurred_at: string; changes: Record<string, unknown>; justification: string | null; outcome: string | null; }
export interface PaginatedSpeakerActivity { count: number; next: string | null; previous: string | null; results: SpeakerActivity[]; }
export interface PaginatedSpeakerPrivacyActivity { count: number; next: string | null; previous: string | null; results: SpeakerPrivacyActivity[]; }
export interface SpeakerLifecycleResponse extends Speaker { assignment_warnings?: Array<{ type: 'EVENT' | 'EVENT_SERIES'; id: number; name: string; start_at: string | null; role: string }>; }

