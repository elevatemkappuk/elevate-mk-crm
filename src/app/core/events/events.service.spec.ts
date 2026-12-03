import '@angular/compiler';

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';

import { API_CONFIG } from '../http/api-config';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  let http: HttpTestingController;
  const apiBaseUrl = 'http://localhost:8000/api/v1';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl } }],
    });
    service = TestBed.inject(EventsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { http.verify(); vi.unstubAllGlobals(); });

  it('opens a directory event using its numeric database id', () => {
    let receivedId: number | undefined;
    service.get(2).subscribe(event => { receivedId = event.id; });
    const request = http.expectOne(`${apiBaseUrl}/events/2/`);
    expect(request.request.method).toBe('GET');
    request.flush({ id: 2, name: 'Imported event' });
    expect(receivedId).toBe(2);
  });

  it('authorizes event PDF retrieval through HttpClient before fetching the exact local stream', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70])));
    vi.stubGlobal('fetch', fetch);
    const pending = firstValueFrom(service.mediaPreviewData(5, 8));
    const request = http.expectOne(`${apiBaseUrl}/events/5/media/8/access/`);
    expect(request.request.method).toBe('GET');
    request.flush({ delivery: 'api-stream', url: '/api/v1/events/5/media/8/preview/', expires_in: null });
    expect((await pending).byteLength).toBe(4);
    expect(fetch).toHaveBeenCalledWith(`${apiBaseUrl}/events/5/media/8/preview/`, expect.objectContaining({ credentials: 'include', redirect: 'error' }));
  });

  it('uses the independent Event Series access and local binary endpoints', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]))));
    const pending = firstValueFrom(service.seriesMediaPreviewData(3, 8));
    const request = http.expectOne(`${apiBaseUrl}/event-series/3/media/8/access/`);
    expect(request.request.method).toBe('GET');
    request.flush({ delivery: 'api-stream', url: `${apiBaseUrl}/event-series/3/media/8/preview/`, expires_in: null });
    expect((await pending).byteLength).toBe(4);
  });
});
