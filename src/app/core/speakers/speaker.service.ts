import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../http/api-config';
import { PaginatedSpeakers, Speaker, SpeakerCreateRequest, SpeakerDirectoryQuery } from './speaker.types';

@Injectable({ providedIn: 'root' })
export class SpeakerService {
  private readonly http = inject(HttpClient); private readonly base = `${inject(API_CONFIG).apiBaseUrl}/speakers`;
  list(query: SpeakerDirectoryQuery): Observable<PaginatedSpeakers> { let params = new HttpParams().set('lifecycle', query.lifecycle).set('privacy', query.privacy).set('ordering', query.ordering).set('page', String(query.page)).set('page_size', String(query.page_size)); for (const [key, value] of [['q', query.q], ['industry', query.industry], ['skill', query.skill], ['event', query.event], ['event_series', query.event_series] ] as const) if (value !== '' && value !== null) params = params.set(key, String(value)); return this.http.get<PaginatedSpeakers>(`${this.base}/`, { params }); }
  create(payload: SpeakerCreateRequest): Observable<Speaker> { return this.http.post<Speaker>(`${this.base}/`, payload); }
  photoPreviewUrl(speakerId: number, retry = 0): string { return `${this.base}/${speakerId}/photo/preview/${retry ? `?preview_attempt=${retry}` : ''}`; }
}
