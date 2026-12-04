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
  it('supports independent space layout and rate mutation routes', () => {
    service.updateSpaceLayout(7, 4, 11, { layout_code: 'Theatre', capacity: 80 }).subscribe();
    const layout = http.expectOne('/api/v1/venues/7/spaces/4/layouts/11/');
    expect(layout.request.method).toBe('PATCH'); expect(layout.request.body).toEqual({ layout_code: 'Theatre', capacity: 80 }); layout.flush({});
    service.createSpaceRate(7, 4, { name: 'From', amount: '125.50', currency_code: 'GBP', unit: 'SESSION', charging_basis: 'STARTING_FROM', conditions: 'Indicative' }).subscribe();
    const rate = http.expectOne('/api/v1/venues/7/spaces/4/rates/');
    expect(rate.request.method).toBe('POST'); expect(rate.request.body.charging_basis).toBe('STARTING_FROM'); rate.flush({});
  });
  it('supports contact editing with primary designation payload', () => {
    service.updateContact(7, 3, { name: 'Venue desk', role: 'Bookings', email: 'desk@example.test', phone: '+441234', notes: 'Call weekdays', is_primary: true }).subscribe();
    const request = http.expectOne('/api/v1/venues/7/contacts/3/');
    expect(request.request.method).toBe('PATCH'); expect(request.request.body.is_primary).toBe(true); request.flush({});
  });
});
