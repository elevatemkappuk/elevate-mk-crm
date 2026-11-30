import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_CONFIG } from '../http/api-config';
import { EventRecord, EventWriteRequest } from './events.types';

@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly baseUrl = `${this.apiConfig.apiBaseUrl}/events`;

  list(): Observable<EventRecord[]> { return this.http.get<EventRecord[]>(`${this.baseUrl}/`); }
  get(id: number): Observable<EventRecord> { return this.http.get<EventRecord>(`${this.baseUrl}/${id}/`); }
  create(request: EventWriteRequest): Observable<EventRecord> { return this.http.post<EventRecord>(`${this.baseUrl}/`, request); }
  update(id: number, request: Partial<EventWriteRequest>): Observable<EventRecord> { return this.http.patch<EventRecord>(`${this.baseUrl}/${id}/`, request); }
  transition(id: number, action: 'publish' | 'unpublish' | 'cancel' | 'postpone' | 'archive' | 'restore', reason?: string): Observable<EventRecord> {
    return this.http.post<EventRecord>(`${this.baseUrl}/${id}/${action}/`, reason ? { reason } : {});
  }
}
