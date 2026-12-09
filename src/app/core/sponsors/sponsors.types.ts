export type SponsorType = 'INDIVIDUAL' | 'ORGANIZATION';
export type SponsorClassification = 'CURRENT' | 'UPCOMING' | 'FORMER' | 'PROSPECTIVE';
export type SponsorLifecycle = 'active' | 'archived' | 'all';
export type SponsorOrdering = 'name' | '-name' | 'created' | '-created';
export type SponsorPageSize = 25 | 50 | 100;

export interface Sponsor {
  id: number;
  sponsor_type: SponsorType;
  display_name: string;
  first_name: string;
  last_name: string;
  organization_name: string;
  description: string;
  industry: string;
  location: string;
  website_url: string;
  linkedin_url: string;
  individual_email: string | null;
  individual_phone: string | null;
  organization_contact_email: string | null;
  organization_contact_phone: string | null;
  organization_representative_name: string | null;
  organization_representative_job_title: string | null;
  organization_representative_email: string | null;
  organization_representative_phone: string | null;
  is_archived: boolean;
  revision: number;
  created_at: string;
  updated_at: string;
  classification: SponsorClassification;
  is_private_projection: boolean;
}

export type SponsorWriteField =
  | 'sponsor_type'
  | 'first_name'
  | 'last_name'
  | 'organization_name'
  | 'website_url'
  | 'linkedin_url'
  | 'description'
  | 'industry'
  | 'location'
  | 'individual_email'
  | 'individual_phone'
  | 'organization_contact_email'
  | 'organization_contact_phone'
  | 'organization_representative_name'
  | 'organization_representative_job_title'
  | 'organization_representative_email'
  | 'organization_representative_phone';

export type SponsorDraft = Pick<Sponsor, SponsorWriteField>;

export interface SponsorWritePayload extends Partial<SponsorDraft> {
  expected_revision?: number;
  confirm_distinct?: boolean;
  duplicate_confirmation?: string;
}

export interface SponsorDirectoryQuery {
  q: string;
  sponsor_type: SponsorType | '';
  classification: SponsorClassification | '';
  lifecycle: SponsorLifecycle;
  ordering: SponsorOrdering;
  page: number;
  page_size: SponsorPageSize;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SponsorDuplicateCandidate {
  id: number;
  display_name: string;
  sponsor_type: SponsorType;
  is_archived: boolean;
  match_basis: string[];
}

export interface SponsorDuplicateConflict {
  code: 'DUPLICATE_REVIEW_REQUIRED';
  detail: string;
  candidates: SponsorDuplicateCandidate[];
  confirmation_token: string;
}

export interface SponsorLifecyclePayload {
  action: 'archive' | 'restore';
  expected_revision: number;
  justification: string;
}

export interface SponsorActivityEvent {
  id: number;
  action: string;
  occurred_at: string;
  actor: { id: number; email: string | null; display_name?: string | null; full_name?: string | null; contact_restricted?: boolean } | null;
  changes: Record<string, { changed?: boolean; from?: string | null; to?: string | null }>;
  metadata: { operation?: string; outcome?: string; reason_provided?: boolean; fields?: string[] };
  reason?: string | null;
  context?: { event_id?: number; event_name?: string; arrangement_id?: number; arrangement_label?: string; related_arrangement?: ArrangementLineageSummary; renewed_from?: ArrangementLineageSummary } | null;
  status_before?: string | null;
  status_after?: string | null;
}

export interface ArrangementActivityEvent {
  id: number;
  action: string;
  label: string;
  occurred_at: string;
  entity_type: string;
  entity_id: string | null;
  actor: { id: number; email: string | null; display_name?: string | null; full_name?: string | null; contact_restricted?: boolean } | null;
  fields: string[];
  changes?: Record<string, { changed?: boolean; from?: string | null; to?: string | null }>;
  reason?: string | null;
  context?: { event_id?: number; event_name?: string; arrangement_id?: number; arrangement_label?: string; related_arrangement?: ArrangementLineageSummary } | null;
  status_before?: string | null;
  status_after?: string | null;
}

export interface SponsorBranding {
  id: number;
  original_filename: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp' | string;
  file_size: number;
  width: number;
  height: number;
  alt_text: string;
  revision: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  preview_url: string;
  access_url: string;
}

export type ArrangementScope = 'EVENT' | 'EVENT_SERIES' | 'ORGANIZATION_WIDE';
export type ArrangementStatus = 'DRAFT' | 'CONFIRMED' | 'TERMINATED' | 'CANCELLED';
export type ArrangementRecognitionStatus = 'PRIVATE' | 'AUTHORISED';
export type ArrangementRecognitionAction = 'AUTHORISE' | 'WITHDRAW';

export interface ArrangementLineageSummary {
  id: number;
  sponsor_name: string;
  start_date: string | null;
  end_date: string | null;
  effective_status: string;
  agreed_amount: string | null;
}

export interface SponsorshipArrangement {
  id: number; sponsor_id: number; sponsor: Sponsor; display_name: string;
  scope: ArrangementScope; target: { type: ArrangementScope; id: number | null; name: string | null };
  contribution_type: 'FINANCIAL' | 'NON_FINANCIAL' | 'MIXED'; agreement_summary: string; agreed_amount: string | null;
  received_amount: string; outstanding_amount: string | null; agreement_date: string | null;
  total_contribution_estimate: string | null; total_commitment_estimate: string | null;
  payment_due_date: string | null; start_date: string | null; end_date: string | null;
  status: ArrangementStatus; effective_status: string; payment_status: 'NOT_APPLICABLE' | 'AGREED' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'; payment_overdue: boolean; publication_authorized: boolean;
  recognition_status: ArrangementRecognitionStatus; available_recognition_actions: ArrangementRecognitionAction[];
  available_actions: string[];
  renewal_lineage: { predecessor: ArrangementLineageSummary | null; successors: ArrangementLineageSummary[] };
  revision: number; created_at: string; updated_at: string; is_private_projection: boolean;
  contributions: ArrangementChild[]; elevate_commitments: ArrangementChild[];
}

export interface SponsorshipArrangementQuery {
  q?: string; sponsor_id?: number; scope?: ArrangementScope; status?: ArrangementStatus;
  effective_status?: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'TERMINATED' | 'CANCELLED';
  contribution_type?: 'FINANCIAL' | 'NON_FINANCIAL' | 'MIXED'; event_id?: number;
  event_series_id?: number; ordering?: 'sponsor' | '-sponsor' | 'start' | '-start' | 'created' | '-created';
  page?: number; page_size?: number;
}
export type ArrangementChildKind = 'contributions' | 'elevate-commitments';
export type ArrangementChildStatus = 'AGREED' | 'PARTIALLY_FULFILLED' | 'FULFILLED' | 'NOT_FULFILLED' | 'CANCELLED';
export interface ArrangementChild {
  id: number; arrangement_id: number; description: string; estimated_value_gbp: string | null;
  target_date: string | null; status: ArrangementChildStatus; revision: number;
  created_at: string; updated_at: string; is_private_projection: boolean;
}
export interface ArrangementChildWritePayload {
  description?: string; estimated_value_gbp?: string | null; target_date?: string | null;
  status?: ArrangementChildStatus; expected_revision: number; expected_arrangement_revision?: number;
}
export interface ArrangementDocument {
  id: number; original_filename: string; mime_type: string; file_size: number; revision: number;
  is_active: boolean; created_at: string; updated_at: string; access_url: string;
}
export interface ArrangementDocumentUpdatePayload {
  expected_revision: number; expected_arrangement_revision?: number; original_filename?: string; file?: File;
}
export interface ArrangementRecognitionMutationPayload { expected_revision: number; justification: string; }
export interface ArrangementPublicRecognitionResponse {
  arrangement_id: number;
  revision: number;
  operation: string;
  arrangement: SponsorshipArrangement;
  recognition_count: number;
  recognitions: Array<{ id: number; revision: number; public_recognition_authorized: boolean; recognition_withdrawn: boolean }>;
}
export interface HistoricalSource { id: number; provenance: string; source_revision: number; }
export interface ContextualRecognition {
  sponsor: Sponsor; sponsor_id: number;
  arrangements: Array<{ id: number; scope: ArrangementScope; status?: string; revision: number; publication_authorized: boolean; provenance: string; excluded: boolean; suppressed: boolean; exclusion_revision: number | null; suppression_revision: number | null }>;
  recognition_authorized: boolean; suppressed: boolean;
}
export interface HistoricalRecognition {
  id: number; event_id: number; event_name: string; event_end_at: string | null; event_timezone: string;
  completion_recorded_at: string | null; sponsor_id: number; historical_display_name: string;
  historical_branding_available: boolean; historical_branding_preview_url: string | null;
  recognition_order: number | null; public_recognition_authorized: boolean; recognition_withdrawn: boolean;
  effective_at: string; recorded_at: string; revision: number;
  corrected_at: string | null; source_arrangements: HistoricalSource[]; available_actions: string[];
}
export interface RecognitionMutationPayload { expected_revision: number; reason: string; }
export interface HistoricalRecognitionMutationPayload {
  expected_revision: number; justification: string;
  public_recognition_authorized?: boolean; recognition_withdrawn?: boolean;
}

