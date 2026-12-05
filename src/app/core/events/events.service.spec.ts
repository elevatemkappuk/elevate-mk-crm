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

  it('uses the verified taxonomy collection routes for active lookup and creation', () => {
    service.listCategories().subscribe();
    const categories = http.expectOne(`${apiBaseUrl}/event-categories/`);
    expect(categories.request.method).toBe('GET');
    categories.flush([]);

    service.createTag({ name: 'Community', slug: 'community' }).subscribe();
    const tags = http.expectOne(`${apiBaseUrl}/event-tags/`);
    expect(tags.request.method).toBe('POST');
    expect(tags.request.body).toEqual({ name: 'Community', slug: 'community' });
    tags.flush({ id: 4, name: 'Community', slug: 'community', is_active: true });
  });

  it('uses separate detail, impact, lifecycle and activity routes for tags', () => {
    service.getTag(4).subscribe();
    expect(http.expectOne(`${apiBaseUrl}/event-tags/4/`).request.method).toBe('GET');
    service.tagImpact(4).subscribe();
    expect(http.expectOne(`${apiBaseUrl}/event-tags/4/impact/`).request.method).toBe('GET');
    service.tagActivity(4).subscribe();
    expect(http.expectOne(`${apiBaseUrl}/event-tags/4/activity/`).request.method).toBe('GET');
    service.tagLifecycle(4, 'deactivate', { reason: 'Retired', confirm: true, expected_updated_at: '2030-01-01T00:00:00Z', impact_token: 'token' }).subscribe();
    const lifecycle = http.expectOne(`${apiBaseUrl}/event-tags/4/lifecycle/`);
    expect(lifecycle.request.method).toBe('POST');
    expect(lifecycle.request.body.action).toBe('deactivate');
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
