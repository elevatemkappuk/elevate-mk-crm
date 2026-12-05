export type LifecycleState = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export interface Venue {
  id: number; name: string; address_line_1: string; address_line_2?: string | null; town: string; postcode: string;
  country_code: string; latitude?: string | null; longitude?: string | null; official_website?: string | null;
  directions?: string | null; parking?: string | null; accessibility_information?: string | null;
  restricted_arrival_instructions?: string | null; internal_notes?: string | null; maximum_capacity?: number | null;
  lifecycle_state: LifecycleState; is_active: boolean;
}
export interface VenueSpace { id: number; venue: number; name: string; code?: string | null; floor?: string | null; room_number?: string | null; description?: string | null; maximum_capacity?: number | null; arrival_instructions?: string | null; accessibility_information?: string | null; restricted_arrival_instructions?: string | null; internal_notes?: string | null; lifecycle_state: LifecycleState; is_active: boolean; }
export interface VenueLayoutCapacity { id: number; venue: number; layout_code: string; capacity: number; is_active?: boolean; reactivate?: boolean; }
export interface VenueSpaceLayoutCapacity { id: number; space: number; layout_code: string; capacity: number; is_active?: boolean; reactivate?: boolean; }
export interface VenueHireRate { id: number; venue: number; name: string; amount?: string | null; currency_code: string; unit: string; charging_basis: string; conditions?: string | null; vat_notes?: string | null; is_active: boolean; }
export interface VenueSpaceHireRate { id: number; space: number; name: string; amount?: string | null; currency_code: string; unit: string; charging_basis: string; conditions?: string | null; vat_notes?: string | null; is_active: boolean; }
export interface FacilityDefinition { id: number; name: string; slug: string; category?: string | null; description?: string | null; is_active: boolean; }
export interface VenueFacility { id: number; venue: number; facility: number; notes?: string | null; is_active: boolean; reactivate?: boolean; }
export interface VenueSpaceFacility { id: number; space: number; facility: number; notes?: string | null; is_active: boolean; reactivate?: boolean; }
export interface BulkFacilityImpact { requested_count: number; existing_active_count: number; removed_assignment_count: number; new_assignment_count: number; impact_token: string; }
export interface VenueContact { id: number; venue: number; name: string; role?: string | null; email?: string | null; phone?: string | null; notes?: string | null; is_primary: boolean; is_active: boolean; }
export interface VenuePhoto { id: number; caption?: string | null; title?: string | null; alt_text?: string | null; mime_type: string; file_size: number | null; width?: number | null; height?: number | null; display_order: number; is_cover: boolean; is_active: boolean; created_at: string; updated_at: string; }
export interface VenueActivity { id: number; action: string; occurred_at: string; actor_id?: number | null; metadata?: { operation?: string; outcome?: string; reason_provided?: boolean; fields?: string[] }; changes?: Record<string, { changed: boolean }>; }
export interface VenueAssociation { events: Array<{ id: number; name: string; start_at: string; status: string; publication_status: string }>; series: Array<{ id: number; title: string; first_start_at: string; is_active: boolean }>; }
export interface VenueDependencies { upcoming_event_ids: number[]; upcoming_event_count: number; active_series_ids: number[]; active_series_count: number; scheduled_publication_event_count: number; }
export interface PaginatedVenues { count: number; next: string | null; previous: string | null; results: Venue[]; }
export interface VenueDirectoryQuery { q: string; lifecycle: string; facility: string; page: number; page_size: number; }
export interface VenueDuplicateCandidate { id: number; name: string; town: string; postcode: string; match_score: number; }
