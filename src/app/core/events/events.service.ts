import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_CONFIG } from '../http/api-config';
import { ProtectedMediaService } from '../media/protected-media.service';
import { PersonDirectoryItem, PaginatedResponse } from '../people/people.types';
import { AgendaItemRemoval, AgendaItemUpdate, AgendaMutationResponse, AgendaReschedulePreview, AgendaItemWrite, EventActivity, EventActivityQuery, EventAgenda, EventAttendeeDiscoveryConfig, EventCategory, EventCategoryCreateRequest, EventCategoryUpdateRequest, EventDirectoryQuery, EventMedia, EventMediaUpdateRequest, EventPageSize, EventParticipationRecord, EventParticipantsResponse, EventRecord, EventRegistrationConfig, EventSeries, EventSeriesWriteRequest, EventTag, EventTagCreateRequest, EventTagUpdateRequest, EventTaxonomyActivity, EventTaxonomyImpact, EventTaxonomyMutationMeta, EventWriteRequest, LocationDetails, LocationFreshness, LocationRefreshPreview, LocationSource, PaginatedEventActivity, PaginatedEventSeries, PaginatedEvents, PrecreationRecurrencePreview, PublicationSchedule, RecurrenceOccurrence, RegistrationEligibilityImpactConfirmation, RegistrationEligibilityImpactPreview, Venue } from './events.types';

@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly protectedMedia = inject(ProtectedMediaService);
  private readonly baseUrl = `${this.apiConfig.apiBaseUrl}/events`;
  private readonly seriesUrl = `${this.apiConfig.apiBaseUrl}/event-series`;

  list(): Observable<EventRecord[]>;
  list(query: EventDirectoryQuery): Observable<PaginatedEvents>;
  list(query?: EventDirectoryQuery): Observable<PaginatedEvents | EventRecord[]> {
    if (!query) return this.http.get<EventRecord[]>(`${this.baseUrl}/`);
    const params = this.queryParams(query as unknown as Record<string, unknown>);
    return this.http.get<PaginatedEvents>(`${this.baseUrl}/`, { params });
  }
  get(id: number): Observable<EventRecord> { return this.http.get<EventRecord>(`${this.baseUrl}/${id}/`); }
  getRegistration(id: number): Observable<{ event_id: number; config: EventRegistrationConfig | null }> { return this.http.get<{ event_id: number; config: EventRegistrationConfig | null }>(`${this.baseUrl}/${id}/registration/`); }
  searchRegistrationPeople(id: number, query: string): Observable<PaginatedResponse<PersonDirectoryItem>> { return this.http.get<PaginatedResponse<PersonDirectoryItem>>(`${this.baseUrl}/${id}/registration/people/`, { params: this.queryParams({ q: query.trim(), page_size: 25 }) }); }
  updateRegistration(id: number, request: Partial<EventRegistrationConfig> & { expected_revision?: number }): Observable<{ event_id: number; config: EventRegistrationConfig }> { return this.http.patch<{ event_id: number; config: EventRegistrationConfig }>(`${this.baseUrl}/${id}/registration/`, request); }
  getAttendeeDiscovery(id: number): Observable<EventAttendeeDiscoveryConfig> { return this.http.get<EventAttendeeDiscoveryConfig>(`${this.baseUrl}/${id}/attendee-discovery/`); }
  updateAttendeeDiscovery(id: number, request: { is_enabled: boolean; revision: number }): Observable<EventAttendeeDiscoveryConfig> { return this.http.patch<EventAttendeeDiscoveryConfig>(`${this.baseUrl}/${id}/attendee-discovery/`, request); }
  previewRegistrationEligibilityImpact(id: number, request: { expected_revision: number; eligibility_policy: Record<string, boolean> }): Observable<RegistrationEligibilityImpactPreview> { return this.http.post<RegistrationEligibilityImpactPreview>(`${this.baseUrl}/${id}/registration/eligibility-impact/preview/`, request); }
  confirmRegistrationEligibilityImpact(id: number, request: { expected_revision: number; eligibility_policy: Record<string, boolean>; impact_token: string; confirm: true }): Observable<RegistrationEligibilityImpactConfirmation> { return this.http.post<RegistrationEligibilityImpactConfirmation>(`${this.baseUrl}/${id}/registration/eligibility-impact/confirm/`, request); }
  overrideRegistration(id: number, request: { expected_revision?: number; registration_open_at?: string | null; registration_close_at?: string | null; cancellation_deadline?: string | null; is_paused?: boolean; justification: string }): Observable<{ event_id: number; config: EventRegistrationConfig }> { return this.http.post<{ event_id: number; config: EventRegistrationConfig }>(`${this.baseUrl}/${id}/registration/override/`, request); }
  participants(id: number, query: { page?: number; page_size?: number; q?: string; lifecycle?: string; registration_method?: string; ticket_status?: string } = {}): Observable<EventParticipantsResponse> { return this.http.get<EventParticipantsResponse>(`${this.baseUrl}/${id}/participants/`, { params: this.queryParams(query) }); }
  addStaffParticipant(id: number, payload: { person_id: number; justification: string }): Observable<EventParticipationRecord> { return this.http.post<EventParticipationRecord>(`${this.baseUrl}/${id}/participants/`, payload); }
  participationAction(participationId: number, action: string, payload: Record<string, unknown> = {}): Observable<EventParticipationRecord> { return this.http.post<EventParticipationRecord>(`${this.apiConfig.apiBaseUrl}/participations/${participationId}/${action}/`, payload); }
  personParticipations(personId: number): Observable<{ results: EventParticipationRecord[] }> { return this.http.get<{ results: EventParticipationRecord[] }>(`${this.apiConfig.apiBaseUrl}/people/${personId}/event-participations/`); }
  getAgenda(id: number): Observable<EventAgenda> { return this.http.get<EventAgenda>(`${this.baseUrl}/${id}/agenda/`); }
  createAgendaItem(id: number, payload: AgendaItemWrite): Observable<AgendaMutationResponse> { return this.http.post<AgendaMutationResponse>(`${this.baseUrl}/${id}/agenda/items/`, payload); }
  updateAgendaItem(id: number, itemId: number, payload: AgendaItemUpdate): Observable<AgendaMutationResponse> { return this.http.patch<AgendaMutationResponse>(`${this.baseUrl}/${id}/agenda/items/${itemId}/`, payload); }
  removeAgendaItem(id: number, itemId: number, payload: AgendaItemRemoval): Observable<EventAgenda> { return this.http.post<EventAgenda>(`${this.baseUrl}/${id}/agenda/items/${itemId}/remove/`, payload); }
  publishAgenda(id: number, revision: number): Observable<EventAgenda> { return this.http.post<EventAgenda>(`${this.baseUrl}/${id}/agenda/publish/`, { expected_agenda_revision: revision, confirm: true }); }
  unpublishAgenda(id: number, revision: number): Observable<EventAgenda> { return this.http.post<EventAgenda>(`${this.baseUrl}/${id}/agenda/unpublish/`, { expected_agenda_revision: revision, confirm: true }); }
  previewAgendaReschedule(id: number, payload: { start_at: string; end_at: string; timezone: string }): Observable<AgendaReschedulePreview> { return this.http.post<AgendaReschedulePreview>(`${this.baseUrl}/${id}/reschedule/preview/`, payload); }
  getSeries(id: number): Observable<EventSeries> { return this.http.get<EventSeries>(`${this.seriesUrl}/${id}/`); }
  listActivity(id: number): Observable<EventActivity[]>;
  listActivity(id: number, query: EventActivityQuery): Observable<PaginatedEventActivity>;
  listActivity(id: number, query?: EventActivityQuery): Observable<EventActivity[] | PaginatedEventActivity> {
    const params = this.queryParams(query as unknown as Record<string, unknown> | undefined);
    return query ? this.http.get<PaginatedEventActivity>(`${this.baseUrl}/${id}/activity/`, { params }) : this.http.get<EventActivity[]>(`${this.baseUrl}/${id}/activity/`);
  }
  listSeriesActivity(id: number): Observable<EventActivity[]> { return this.http.get<EventActivity[]>(`${this.seriesUrl}/${id}/activity/`); }
  create(request: EventWriteRequest): Observable<EventRecord> { return this.http.post<EventRecord>(`${this.baseUrl}/`, request); }
  update(id: number, request: Partial<EventWriteRequest>): Observable<EventRecord> { return this.http.patch<EventRecord>(`${this.baseUrl}/${id}/`, request); }
  reschedule(id: number, request: { start_at: string; end_at: string | null; timezone: string; reason: string; agenda_mode?: 'REJECT_INVALID' | 'SHIFT_AGENDA'; expected_event_schedule?: Record<string, string | null>; expected_agenda_revision?: number }): Observable<EventRecord> { return this.http.post<EventRecord>(`${this.baseUrl}/${id}/reschedule/`, request); }
  delete(id: number, review?: { agenda_revision?: number; agenda_publication_status?: string; agenda_item_count?: number }, confirmationText = 'DELETE EVENT'): Observable<{ deleted: boolean; evidence_id: number }> {
    return this.http.delete<{ deleted: boolean; evidence_id: number }>(`${this.baseUrl}/${id}/delete/`, { body: { confirmation_text: confirmationText, ...(review?.agenda_revision !== undefined ? { expected_agenda_revision: review.agenda_revision } : {}), ...(review?.agenda_publication_status ? { expected_agenda_publication_status: review.agenda_publication_status } : {}), ...(review?.agenda_item_count !== undefined ? { expected_agenda_item_count: review.agenda_item_count } : {}) } });
  }
  transition(id: number, action: 'publish' | 'unpublish' | 'cancel' | 'postpone' | 'reinstate' | 'archive' | 'restore', reason?: string): Observable<EventRecord> {
    return this.http.post<EventRecord>(`${this.baseUrl}/${id}/${action}/`, reason ? { reason } : {});
  }
  complete(id: number, payload: { confirm_completion: true; justification: string; actual_end_at?: string | null }): Observable<EventRecord> {
    return this.http.post<EventRecord>(`${this.baseUrl}/${id}/complete/`, payload);
  }
  listSchedules(id: number): Observable<PublicationSchedule[]> { return this.http.get<PublicationSchedule[]>(`${this.baseUrl}/${id}/publication-schedules/`); }
  schedulePublication(id: number, action: 'PUBLISH' | 'UNPUBLISH', executeAt: string, idempotencyKey: string): Observable<PublicationSchedule> {
    return this.http.post<PublicationSchedule>(`${this.baseUrl}/${id}/publication-schedules/`, { action, execute_at: executeAt, idempotency_key: idempotencyKey });
  }
  cancelSchedule(id: number, scheduleId: number): Observable<{ id: number; status: PublicationSchedule['status'] }> {
    return this.http.post<{ id: number; status: PublicationSchedule['status'] }>(`${this.baseUrl}/${id}/publication-schedules/${scheduleId}/cancel/`, {});
  }
  listMedia(id: number): Observable<EventMedia[]> { return this.http.get<EventMedia[]>(`${this.baseUrl}/${id}/media/`); }
  mediaPreviewUrl(id: number, mediaId: number): string { return `${this.baseUrl}/${id}/media/${mediaId}/preview/`; }
  mediaPreviewData(id: number, mediaId: number, signal?: AbortSignal): Observable<ArrayBuffer> {
    return this.protectedMedia.load$(`${this.baseUrl}/${id}/media/${mediaId}/access/`, this.mediaPreviewUrl(id, mediaId), signal);
  }
  addMedia(id: number, values: { file?: File; purpose: string; media_kind: string; title: string; caption: string; alt_text?: string; access_mode: string; external_provider?: string; external_video_id?: string }): Observable<EventMedia> {
    const body = new FormData();
    Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== '') body.append(key, value instanceof File ? value : String(value)); });
    return this.http.post<EventMedia>(`${this.baseUrl}/${id}/media/`, body);
  }
  updateMedia(id: number, mediaId: number, request: EventMediaUpdateRequest): Observable<EventMedia> { return this.http.patch<EventMedia>(`${this.baseUrl}/${id}/media/${mediaId}/`, request); }
  removeMedia(id: number, mediaId: number, expectedRevision: number): Observable<void> { return this.http.delete<void>(`${this.baseUrl}/${id}/media/${mediaId}/`, { body: { expected_revision: expectedRevision } }); }
  listSeriesMedia(id: number): Observable<EventMedia[]> { return this.http.get<EventMedia[]>(`${this.seriesUrl}/${id}/media/`); }
  seriesMediaPreviewUrl(id: number, mediaId: number): string { return `${this.seriesUrl}/${id}/media/${mediaId}/preview/`; }
  seriesMediaPreviewData(id: number, mediaId: number, signal?: AbortSignal): Observable<ArrayBuffer> {
    return this.protectedMedia.load$(`${this.seriesUrl}/${id}/media/${mediaId}/access/`, this.seriesMediaPreviewUrl(id, mediaId), signal);
  }
  addSeriesMedia(id: number, values: { file?: File; purpose: string; media_kind: string; title: string; caption: string; alt_text?: string; access_mode: string; external_provider?: string; external_video_id?: string }): Observable<EventMedia> {
    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => { if (value !== undefined) data.append(key, value instanceof File ? value : String(value)); });
    return this.http.post<EventMedia>(`${this.seriesUrl}/${id}/media/`, data);
  }
  updateSeriesMedia(id: number, mediaId: number, values: EventMediaUpdateRequest): Observable<EventMedia> { return this.http.patch<EventMedia>(`${this.seriesUrl}/${id}/media/${mediaId}/`, values); }
  removeSeriesMedia(id: number, mediaId: number, expectedRevision: number): Observable<void> { return this.http.delete<void>(`${this.seriesUrl}/${id}/media/${mediaId}/`, { body: { expected_revision: expectedRevision } }); }
  listSeries(filters?: { categories?: number[]; tags?: number[]; page?: number; page_size?: EventPageSize }): Observable<EventSeries[] | PaginatedEventSeries> {
    const params = this.queryParams(filters as unknown as Record<string, unknown> | undefined);
    return this.http.get<EventSeries[] | PaginatedEventSeries>(`${this.seriesUrl}/`, { params });
  }
  createSeries(request: EventSeriesWriteRequest): Observable<EventSeries> { return this.http.post<EventSeries>(`${this.seriesUrl}/`, request); }
  recurrencePreview(seriesId: number): Observable<RecurrenceOccurrence[]> { return this.http.get<RecurrenceOccurrence[]>(`${this.seriesUrl}/${seriesId}/recurrence-preview/`); }
  precreationRecurrencePreview(request: { timezone: string; first_start_at: string; default_duration_minutes: number; frequency: string; interval: number; generation_mode: string; generation_until: string | null; rolling_horizon_days: number }): Observable<PrecreationRecurrencePreview> {
    return this.http.post<PrecreationRecurrencePreview>(`${this.seriesUrl}/recurrence-preview/`, request);
  }
  generateOccurrences(seriesId: number, limit = 100): Observable<EventRecord[]> { return this.http.post<EventRecord[]>(`${this.seriesUrl}/${seriesId}/generate/`, { limit }); }
  updateSeries(id: number, request: Partial<EventSeriesWriteRequest>): Observable<EventSeries> { return this.http.patch<EventSeries>(`${this.seriesUrl}/${id}/`, request); }
  applyFutureSeriesUpdate(id: number, fromOccurrenceKey: string, changes: Record<string, unknown>, includeCustomized = false): Observable<{ updated_count: number; updated_event_ids: number[] }> {
    return this.http.post<{ updated_count: number; updated_event_ids: number[] }>(`${this.seriesUrl}/${id}/future-update/`, { from_occurrence_key: fromOccurrenceKey, changes, include_customized: includeCustomized });
  }
  listCategories(includeInactive = false): Observable<EventCategory[]> { return this.http.get<EventCategory[]>(`${this.apiConfig.apiBaseUrl}/event-categories/`, { params: includeInactive ? { is_active: 'all' } : {} }); }
  listTags(includeInactive = false): Observable<EventTag[]> { return this.http.get<EventTag[]>(`${this.apiConfig.apiBaseUrl}/event-tags/`, { params: includeInactive ? { is_active: 'all' } : {} }); }

  private queryParams(values?: Record<string, unknown>): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(values ?? {})) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        params = params.set(key, value.join(','));
        continue;
      }
      params = params.set(key, String(value));
    }
    return params;
  }

  createCategory(request: EventCategoryCreateRequest): Observable<EventCategory> { return this.http.post<EventCategory>(`${this.apiConfig.apiBaseUrl}/event-categories/`, request); }
  createTag(request: EventTagCreateRequest): Observable<EventTag> { return this.http.post<EventTag>(`${this.apiConfig.apiBaseUrl}/event-tags/`, request); }
  getCategory(id: number): Observable<EventCategory> { return this.http.get<EventCategory>(`${this.apiConfig.apiBaseUrl}/event-categories/${id}/`); }
  getTag(id: number): Observable<EventTag> { return this.http.get<EventTag>(`${this.apiConfig.apiBaseUrl}/event-tags/${id}/`); }
  updateCategory(id: number, request: EventCategoryUpdateRequest, meta: EventTaxonomyMutationMeta = {}): Observable<EventCategory> { return this.http.patch<EventCategory>(`${this.apiConfig.apiBaseUrl}/event-categories/${id}/`, { ...request, ...meta }); }
  updateTag(id: number, request: EventTagUpdateRequest, meta: EventTaxonomyMutationMeta = {}): Observable<EventTag> { return this.http.patch<EventTag>(`${this.apiConfig.apiBaseUrl}/event-tags/${id}/`, { ...request, ...meta }); }
  categoryLifecycle(id: number, action: 'deactivate' | 'reactivate', meta: EventTaxonomyMutationMeta): Observable<EventCategory> { return this.http.post<EventCategory>(`${this.apiConfig.apiBaseUrl}/event-categories/${id}/lifecycle/`, { action, ...meta }); }
  tagLifecycle(id: number, action: 'deactivate' | 'reactivate', meta: EventTaxonomyMutationMeta): Observable<EventTag> { return this.http.post<EventTag>(`${this.apiConfig.apiBaseUrl}/event-tags/${id}/lifecycle/`, { action, ...meta }); }
  categoryImpact(id: number): Observable<EventTaxonomyImpact> { return this.http.get<EventTaxonomyImpact>(`${this.apiConfig.apiBaseUrl}/event-categories/${id}/impact/`); }
  tagImpact(id: number): Observable<EventTaxonomyImpact> { return this.http.get<EventTaxonomyImpact>(`${this.apiConfig.apiBaseUrl}/event-tags/${id}/impact/`); }
  categoryActivity(id: number): Observable<EventTaxonomyActivity[]> { return this.http.get<EventTaxonomyActivity[]>(`${this.apiConfig.apiBaseUrl}/event-categories/${id}/activity/`); }
  tagActivity(id: number): Observable<EventTaxonomyActivity[]> { return this.http.get<EventTaxonomyActivity[]>(`${this.apiConfig.apiBaseUrl}/event-tags/${id}/activity/`); }
  listVenues(): Observable<Venue[]> { return this.http.get<Venue[]>(`${this.apiConfig.apiBaseUrl}/venues/`); }
  locationNavigation(id: number, series = false): Observable<{ available: boolean; url: string | null; source: string }> { return this.http.get<{ available: boolean; url: string | null; source: string }>(`${series ? this.seriesUrl : this.baseUrl}/${id}/location/navigation/`); }
  locationFreshness(id: number, series = false): Observable<LocationFreshness> { return this.http.get<LocationFreshness>(`${series ? this.seriesUrl : this.baseUrl}/${id}/location/freshness/`); }
  previewLocationRefresh(id: number, series = false): Observable<LocationRefreshPreview> { return this.http.post<LocationRefreshPreview>(`${series ? this.seriesUrl : this.baseUrl}/${id}/location-refresh/preview/`, {}); }
  applyLocationRefresh(id: number, payload: { reason: string; confirm: true; expected_revision?: string | null; expected_candidate_revision: string }, series = false): Observable<EventRecord | EventSeries> { return this.http.post<EventRecord | EventSeries>(`${series ? this.seriesUrl : this.baseUrl}/${id}/location-refresh/apply/`, payload); }
  bulkLocationRefresh(recordType: 'events' | 'event-series', record_ids: number[], reason: string, expected_revisions: Record<string, string> = {}): Observable<Array<EventRecord | EventSeries>> { return this.http.post<Array<EventRecord | EventSeries>>(`${this.apiConfig.apiBaseUrl}/location-refresh/${recordType}/bulk/`, { record_ids, reason, confirm: true, expected_revisions }); }
  updateFutureSeries(id: number, fromOccurrenceKey: string, changes: Record<string, unknown>, includeCustomized = false): Observable<{ updated_count: number; updated_event_ids: number[] }> { return this.applyFutureSeriesUpdate(id, fromOccurrenceKey, changes, includeCustomized); }
  recoverSeries(id: number, action: 'preview' | 'apply', payload: { reason: string; confirm: boolean; expected_revision?: string; limit?: number }): Observable<unknown> { return this.http.post(`${this.seriesUrl}/${id}/recovery/${action}/`, payload); }
}
