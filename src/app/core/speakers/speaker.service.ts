import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../http/api-config';
import { PaginatedSpeakerActivity, PaginatedSpeakerPrivacyActivity, PaginatedSpeakers, ParentSpeakerAssignment, Speaker, SpeakerAssignment, SpeakerAssignmentCreateRequest, SpeakerCreateRequest, SpeakerDirectoryQuery, SpeakerLifecycleResponse, SpeakerPhotograph, SpeakerRole } from './speaker.types';

@Injectable({ providedIn: 'root' })
export class SpeakerService {
  private readonly http = inject(HttpClient); private readonly apiConfig = inject(API_CONFIG); private readonly base = `${this.apiConfig.apiBaseUrl}/speakers`;
  list(query: SpeakerDirectoryQuery): Observable<PaginatedSpeakers> { let params = new HttpParams().set('lifecycle', query.lifecycle).set('privacy', query.privacy).set('ordering', query.ordering).set('page', String(query.page)).set('page_size', String(query.page_size)); for (const [key, value] of [['q', query.q], ['industry', query.industry], ['skill', query.skill], ['event', query.event], ['event_series', query.event_series] ] as const) if (value !== '' && value !== null) params = params.set(key, String(value)); return this.http.get<PaginatedSpeakers>(`${this.base}/`, { params }); }
  create(payload: SpeakerCreateRequest): Observable<Speaker> { return this.http.post<Speaker>(`${this.base}/`, payload); }
  get(id: number): Observable<Speaker> { return this.http.get<Speaker>(`${this.base}/${id}/`); }
  update(id: number, payload: Partial<SpeakerCreateRequest> & { expected_revision: number }): Observable<Speaker> { return this.http.patch<Speaker>(`${this.base}/${id}/`, payload); }
  setConsumerVisibility(id: number, enabled: boolean, expected_revision: number): Observable<Speaker> { return this.http.post<Speaker>(`${this.base}/${id}/consumer-visibility/`, { enabled, expected_revision }); }
  lifecycle(id: number, action: 'archive' | 'restore', expected_revision: number): Observable<unknown> { return this.http.post<SpeakerLifecycleResponse>(`${this.base}/${id}/lifecycle/`, { action, expected_revision }); }
  privacy(id: number, action: 'restrict' | 'restore', justification: string, expected_revision: number): Observable<unknown> { return this.http.post<Speaker>(`${this.base}/${id}/privacy/${action}/`, { justification, expected_revision }); }
  assignments(id: number): Observable<SpeakerAssignment[]> { return this.http.get<SpeakerAssignment[]>(`${this.base}/${id}/assignments/`); }
  activity(id: number): Observable<PaginatedSpeakerActivity> { return this.http.get<PaginatedSpeakerActivity>(`${this.base}/${id}/activity/`); }
  privacyActivity(id: number): Observable<PaginatedSpeakerPrivacyActivity> { return this.http.get<PaginatedSpeakerPrivacyActivity>(`${this.base}/${id}/privacy/activity/`); }
  uploadPhoto(id: number, file: File, expected_revision: number): Observable<SpeakerPhotograph & { speaker_revision: number }> { const data = new FormData(); data.append('file', file); data.append('expected_revision', String(expected_revision)); return this.http.post<SpeakerPhotograph & { speaker_revision: number }>(`${this.base}/${id}/photo/`, data); }
  removePhoto(id: number, expected_revision: number): Observable<unknown> { return this.http.delete<{ photograph: null; revision: number }>(`${this.base}/${id}/photo/`, { body: { expected_revision } }); }
  listAssignments(parentType: 'event' | 'event-series', parentId: number, includeRemoved = true): Observable<ParentSpeakerAssignment[]> { return this.http.get<ParentSpeakerAssignment[]>(`${this.assignmentBase(parentType, parentId)}/`, { params: new HttpParams().set('include_removed', String(includeRemoved)) }); }
  assign(parentType: 'event' | 'event-series', parentId: number, payload: SpeakerAssignmentCreateRequest): Observable<ParentSpeakerAssignment> { return this.http.post<ParentSpeakerAssignment>(`${this.assignmentBase(parentType, parentId)}/`, payload); }
  updateAssignment(parentType: 'event' | 'event-series', parentId: number, assignmentId: number, primary_role: SpeakerRole, expected_revision: number): Observable<ParentSpeakerAssignment> { return this.http.patch<ParentSpeakerAssignment>(`${this.assignmentBase(parentType, parentId)}/${assignmentId}/`, { primary_role, expected_revision }); }
  removeAssignment(parentType: 'event' | 'event-series', parentId: number, assignmentId: number, expected_revision: number): Observable<unknown> { return this.http.delete(`${this.assignmentBase(parentType, parentId)}/${assignmentId}/`, { body: { expected_revision } }); }
  reinstateAssignment(parentType: 'event' | 'event-series', parentId: number, assignmentId: number, expected_revision: number): Observable<ParentSpeakerAssignment> { return this.http.post<ParentSpeakerAssignment>(`${this.assignmentBase(parentType, parentId)}/${assignmentId}/reinstate/`, { expected_revision }); }
  photoPreviewUrl(speakerId: number, retry = 0): string { return `${this.base}/${speakerId}/photo/preview/${retry ? `?preview_attempt=${retry}` : ''}`; }
  private assignmentBase(parentType: 'event' | 'event-series', parentId: number): string { return `${this.apiConfig.apiBaseUrl}/${parentType === 'event' ? 'events' : 'event-series'}/${parentId}/speakers`; }
}
