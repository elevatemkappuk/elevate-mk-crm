import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { API_CONFIG } from '../http/api-config';
import {
  PaginatedResponse,
  Sponsor,
  SponsorActivityEvent,
  ArrangementActivityEvent,
  SponsorBranding,
  SponsorDirectoryQuery,
  SponsorLifecyclePayload,
  SponsorWritePayload,
  ArrangementChild,
  ArrangementChildKind,
  ArrangementChildWritePayload,
  ArrangementDocument,
  ArrangementDocumentUpdatePayload,
  ArrangementPublicRecognitionResponse,
  ArrangementRecognitionMutationPayload,
  HistoricalRecognitionMutationPayload,
  RecognitionMutationPayload,
  SponsorshipArrangement,
  SponsorshipArrangementQuery,
  ContextualRecognition,
  HistoricalRecognition,
} from './sponsors.types';
import type { SponsorDashboardData, SponsorDashboardPeriod } from './sponsor-dashboard.types';

@Injectable({ providedIn: 'root' })
export class SponsorsService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_CONFIG).apiBaseUrl;
  private readonly baseUrl = `${this.apiBaseUrl}/sponsors`;

  list(query: SponsorDirectoryQuery): Observable<PaginatedResponse<Sponsor>> {
    let params = new HttpParams()
      .set('lifecycle', query.lifecycle)
      .set('ordering', query.ordering)
      .set('page', String(query.page))
      .set('page_size', String(query.page_size));
    if (query.q.trim()) params = params.set('q', query.q.trim());
    if (query.sponsor_type) params = params.set('sponsor_type', query.sponsor_type);
    if (query.classification) params = params.set('classification', query.classification);
    return this.http.get<PaginatedResponse<Sponsor>>(`${this.baseUrl}/`, { params });
  }

  dashboard(period: SponsorDashboardPeriod = 'current_year', year?: number, startDate?: string, endDate?: string): Observable<SponsorDashboardData> {
    let params = new HttpParams().set('period', period);
    if (period === 'selected_year' && year !== undefined) params = params.set('year', String(year));
    if (period === 'custom' && startDate && endDate) params = params.set('start_date', startDate).set('end_date', endDate);
    return this.http.get<SponsorDashboardData>(`${this.baseUrl}/dashboard/`, { params });
  }

  get(id: number): Observable<Sponsor> {
    return this.http.get<Sponsor>(`${this.baseUrl}/${id}/`);
  }

  create(payload: SponsorWritePayload): Observable<Sponsor> {
    return this.http.post<Sponsor>(`${this.baseUrl}/`, payload);
  }

  update(id: number, payload: SponsorWritePayload & { expected_revision: number }): Observable<Sponsor> {
    return this.http.patch<Sponsor>(`${this.baseUrl}/${id}/`, payload);
  }

  changeLifecycle(id: number, payload: SponsorLifecyclePayload): Observable<Sponsor> {
    return this.http.post<Sponsor>(`${this.baseUrl}/${id}/lifecycle/`, payload);
  }

  activity(id: number, page = 1): Observable<PaginatedResponse<SponsorActivityEvent>> {
    return this.http.get<PaginatedResponse<SponsorActivityEvent>>(`${this.baseUrl}/${id}/activity/`, {
      params: new HttpParams().set('page', String(page)).set('page_size', '25'),
    });
  }

  branding(id: number, status: 'active' | 'inactive' | 'all' = 'all'): Observable<SponsorBranding[]> {
    return this.http.get<SponsorBranding[]>(`${this.baseUrl}/${id}/branding/`, { params: new HttpParams().set('status', status) });
  }

  uploadBranding(id: number, file: File, expectedRevision: number, altText = ''): Observable<SponsorBranding> {
    const body = new FormData();
    body.append('file', file);
    body.append('expected_revision', String(expectedRevision));
    body.append('alt_text', altText);
    return this.http.post<SponsorBranding>(`${this.baseUrl}/${id}/branding/`, body);
  }

  updateBranding(id: number, brandingId: number, payload: { expected_revision: number; expected_sponsor_revision?: number; alt_text?: string; file?: File }): Observable<SponsorBranding> {
    const body = new FormData();
    body.append('expected_revision', String(payload.expected_revision));
    if (payload.expected_sponsor_revision !== undefined) body.append('expected_sponsor_revision', String(payload.expected_sponsor_revision));
    if (payload.alt_text !== undefined) body.append('alt_text', payload.alt_text);
    if (payload.file) body.append('file', payload.file);
    return this.http.patch<SponsorBranding>(`${this.baseUrl}/${id}/branding/${brandingId}/`, body);
  }

  removeBranding(id: number, brandingId: number, expectedRevision: number, expectedSponsorRevision?: number): Observable<SponsorBranding> {
    const body = new FormData();
    body.append('expected_revision', String(expectedRevision));
    if (expectedSponsorRevision !== undefined) body.append('expected_sponsor_revision', String(expectedSponsorRevision));
    return this.http.delete<SponsorBranding>(`${this.baseUrl}/${id}/branding/${brandingId}/`, { body });
  }

  arrangements(query: SponsorshipArrangementQuery = {}): Observable<PaginatedResponse<SponsorshipArrangement>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value)); });
    return this.http.get<PaginatedResponse<SponsorshipArrangement>>(`${this.baseUrl}/arrangements/`, { params });
  }

  arrangement(id: number): Observable<SponsorshipArrangement> { return this.http.get<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/`); }
  arrangementActivity(id: number, page = 1): Observable<PaginatedResponse<ArrangementActivityEvent>> {
    return this.http.get<PaginatedResponse<ArrangementActivityEvent>>(`${this.baseUrl}/arrangements/${id}/activity/`, {
      params: new HttpParams().set('page', String(page)).set('page_size', '25'),
    });
  }

  createArrangement(payload: Record<string, unknown>): Observable<SponsorshipArrangement> { return this.http.post<SponsorshipArrangement>(`${this.baseUrl}/arrangements/`, payload); }
  updateArrangement(id: number, payload: Record<string, unknown>): Observable<SponsorshipArrangement> { return this.http.patch<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/`, payload); }
  confirmArrangement(id: number, expectedRevision: number): Observable<SponsorshipArrangement> { return this.http.post<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/confirm/`, { expected_revision: expectedRevision }); }
  amendArrangement(id: number, payload: Record<string, unknown>): Observable<SponsorshipArrangement> { return this.http.post<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/amend/`, payload); }
  changeArrangementLifecycle(id: number, payload: Record<string, unknown>): Observable<SponsorshipArrangement> { return this.http.post<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/lifecycle/`, payload); }
  renewArrangement(id: number, payload: Record<string, unknown>): Observable<SponsorshipArrangement> { return this.http.post<SponsorshipArrangement>(`${this.baseUrl}/arrangements/${id}/renew/`, payload); }
  authorizeArrangementPublicRecognition(id: number, payload: ArrangementRecognitionMutationPayload): Observable<ArrangementPublicRecognitionResponse> { return this.http.post<ArrangementPublicRecognitionResponse>(`${this.baseUrl}/arrangements/${id}/public-recognition/authorize/`, payload); }
  withdrawArrangementPublicRecognition(id: number, payload: ArrangementRecognitionMutationPayload): Observable<ArrangementPublicRecognitionResponse> { return this.http.post<ArrangementPublicRecognitionResponse>(`${this.baseUrl}/arrangements/${id}/public-recognition/withdraw/`, payload); }

  arrangementChildren(id: number, kind: ArrangementChildKind): Observable<PaginatedResponse<ArrangementChild>> {
    return this.http.get<PaginatedResponse<ArrangementChild>>(`${this.baseUrl}/arrangements/${id}/${kind}/`, { params: new HttpParams().set('page_size', '100') });
  }

  createArrangementChild(id: number, kind: ArrangementChildKind, payload: ArrangementChildWritePayload): Observable<ArrangementChild> {
    const { expected_arrangement_revision: _unusedParentRevision, ...createPayload } = payload;
    return this.http.post<ArrangementChild>(`${this.baseUrl}/arrangements/${id}/${kind}/`, createPayload);
  }

  updateArrangementChild(id: number, kind: ArrangementChildKind, childId: number, payload: ArrangementChildWritePayload): Observable<ArrangementChild> {
    return this.http.patch<ArrangementChild>(`${this.baseUrl}/arrangements/${id}/${kind}/${childId}/`, payload);
  }

  arrangementDocuments(id: number, status: 'active' | 'inactive' | 'all' = 'all'): Observable<ArrangementDocument[]> {
    return this.http.get<ArrangementDocument[]>(`${this.baseUrl}/arrangements/${id}/documents/`, { params: new HttpParams().set('status', status) });
  }

  uploadArrangementDocument(id: number, file: File, expectedRevision: number): Observable<ArrangementDocument> {
    const body = new FormData(); body.append('file', file); body.append('expected_revision', String(expectedRevision));
    return this.http.post<ArrangementDocument>(`${this.baseUrl}/arrangements/${id}/documents/`, body);
  }

  updateArrangementDocument(id: number, documentId: number, payload: ArrangementDocumentUpdatePayload): Observable<ArrangementDocument> {
    const body = new FormData();
    body.append('expected_revision', String(payload.expected_revision));
    if (payload.expected_arrangement_revision !== undefined) body.append('expected_arrangement_revision', String(payload.expected_arrangement_revision));
    if (payload.original_filename !== undefined) body.append('original_filename', payload.original_filename);
    if (payload.file) body.append('file', payload.file);
    return this.http.patch<ArrangementDocument>(`${this.baseUrl}/arrangements/${id}/documents/${documentId}/`, body);
  }

  removeArrangementDocument(id: number, documentId: number, expectedRevision: number, expectedArrangementRevision?: number): Observable<ArrangementDocument> {
    const body = new FormData(); body.append('expected_revision', String(expectedRevision));
    if (expectedArrangementRevision !== undefined) body.append('expected_arrangement_revision', String(expectedArrangementRevision));
    return this.http.delete<ArrangementDocument>(`${this.baseUrl}/arrangements/${id}/documents/${documentId}/`, { body });
  }

  setEventRecognitionExclusion(eventId: number, arrangementId: number, payload: RecognitionMutationPayload, restore = false): Observable<{ id: number; revision: number; is_active: boolean }> {
    return this.http.post<{ id: number; revision: number; is_active: boolean }>(`${inject(API_CONFIG).apiBaseUrl}/events/${eventId}/sponsorship-arrangements/${arrangementId}/exclusion${restore ? '/restore' : ''}/`, payload);
  }

  setEventRecognitionSuppression(eventId: number, arrangementId: number, payload: RecognitionMutationPayload, restore = false): Observable<{ id: number; revision: number; is_active: boolean }> {
    return this.http.post<{ id: number; revision: number; is_active: boolean }>(`${inject(API_CONFIG).apiBaseUrl}/events/${eventId}/sponsorship-arrangements/${arrangementId}/suppression${restore ? '/restore' : ''}/`, payload);
  }

  authorizeHistoricalRecognition(id: number, payload: HistoricalRecognitionMutationPayload, withdraw = false): Observable<HistoricalRecognition> {
    return this.http.post<HistoricalRecognition>(`${inject(API_CONFIG).apiBaseUrl}/historical-sponsor-recognitions/${id}/${withdraw ? 'withdraw' : 'retrospective'}/`, payload);
  }

  correctHistoricalRecognition(id: number, payload: HistoricalRecognitionMutationPayload & { public_recognition_authorized?: boolean; recognition_withdrawn?: boolean }): Observable<HistoricalRecognition> {
    return this.http.post<HistoricalRecognition>(`${inject(API_CONFIG).apiBaseUrl}/historical-sponsor-recognitions/${id}/correct/`, payload);
  }

  eventSponsorships(eventId: number): Observable<ContextualRecognition[]> { return this.http.get<ContextualRecognition[]>(`${this.apiBaseUrl}/events/${eventId}/sponsorships/`); }

  eventSeriesSponsorships(seriesId: number): Observable<ContextualRecognition[]> { return this.http.get<ContextualRecognition[]>(`${this.apiBaseUrl}/event-series/${seriesId}/sponsorships/`); }

  historicalRecognitions(eventId?: number, sponsorId?: number, page = 1, pageSize = 25): Observable<PaginatedResponse<HistoricalRecognition>> {
    let params = new HttpParams().set('page', String(page)).set('page_size', String(pageSize)); if (eventId !== undefined) params = params.set('event_id', String(eventId)); if (sponsorId !== undefined) params = params.set('sponsor_id', String(sponsorId));
    return this.http.get<HistoricalRecognition[] | PaginatedResponse<HistoricalRecognition>>(`${inject(API_CONFIG).apiBaseUrl}/historical-sponsor-recognitions/`, { params }).pipe(
      map(response => Array.isArray(response) ? { count: response.length, next: null, previous: null, results: response } : response),
    );
  }

  historicalRecognition(id: number): Observable<HistoricalRecognition> { return this.http.get<HistoricalRecognition>(`${inject(API_CONFIG).apiBaseUrl}/historical-sponsor-recognitions/${id}/`); }
}

