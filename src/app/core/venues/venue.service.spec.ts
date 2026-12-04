import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { API_CONFIG } from '../http/api-config';
import { VenueService } from './venue.service';

describe('VenueService', () => {
  let service: VenueService; let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }] }); service = TestBed.inject(VenueService); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());
  it('requests paginated directory results with lifecycle and search filters', () => { service.list({ q: 'Hall', lifecycle: 'ACTIVE,INACTIVE', facility: '', page: 1, page_size: 25 }).subscribe(); const request = http.expectOne(r => r.url === '/api/v1/venues/' && r.params.get('q') === 'Hall'); expect(request.request.method).toBe('GET'); expect(request.request.params.get('lifecycle')).toBe('ACTIVE,INACTIVE'); request.flush({ count: 0, next: null, previous: null, results: [] }); });
  it('uses the protected nested photo routes', () => { service.photoPreviewUrl(7, 9); expect(service.photoPreviewUrl(7, 9)).toBe('/api/v1/venues/7/photos/9/preview/'); });
});
