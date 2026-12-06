import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '../http/api-config';
import { SpeakerService } from './speaker.service';

describe('SpeakerService', () => {
  let service: SpeakerService; let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [SpeakerService, provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }] }); service = TestBed.inject(SpeakerService); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());
  it('requests the paginated directory using the backend query contract', () => { service.list({ q: 'Ada', lifecycle: 'active', privacy: 'all', industry: 3, skill: '', event: '', event_series: '', ordering: 'name', page: 2, page_size: 50 }).subscribe(); const request = http.expectOne(r => r.url === '/api/v1/speakers/'); expect(request.request.method).toBe('GET'); expect(request.request.params.get('q')).toBe('Ada'); expect(request.request.params.get('industry')).toBe('3'); expect(request.request.params.get('page')).toBe('2'); request.flush({ count: 0, next: null, previous: null, results: [] }); });
  it('uses the authenticated API preview route', () => { expect(service.photoPreviewUrl(7)).toBe('/api/v1/speakers/7/photo/preview/'); expect(service.photoPreviewUrl(7, 1)).toBe('/api/v1/speakers/7/photo/preview/?preview_attempt=1'); });
  it('uses the Event assignment contract with revision and lifecycle payloads', () => { service.assign('event', 12, { speaker_id: 7, primary_role: 'KEYNOTE' }).subscribe(); let request = http.expectOne('/api/v1/event/12/speakers/'); expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({ speaker_id: 7, primary_role: 'KEYNOTE' }); request.flush({}); service.updateAssignment('event', 12, 4, 'HOST', 3).subscribe(); request = http.expectOne('/api/v1/event/12/speakers/4/'); expect(request.request.method).toBe('PATCH'); expect(request.request.body).toEqual({ primary_role: 'HOST', expected_revision: 3 }); request.flush({}); service.removeAssignment('event', 12, 4, 4).subscribe(); request = http.expectOne('/api/v1/event/12/speakers/4/'); expect(request.request.method).toBe('DELETE'); expect(request.request.body).toEqual({ expected_revision: 4 }); request.flush({}); });
  it('uses the Event Series assignment route and requests removed history', () => { service.listAssignments('event-series', 9).subscribe(); const request = http.expectOne(r => r.url === '/api/v1/event-series/9/speakers/'); expect(request.request.params.get('include_removed')).toBe('true'); request.flush([]); });
});
