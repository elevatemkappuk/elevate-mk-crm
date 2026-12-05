import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_CONFIG } from '../http/api-config';
import { CatalogueService } from './catalogue.service';

describe('CatalogueService', () => {
  let service: CatalogueService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }] });
    service = TestBed.inject(CatalogueService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses supported facility filters and public UUID category values', () => {
    service.facilities({ q: 'chairs', active: 'true', category: 'category-uuid' }).subscribe();
    const request = http.expectOne('/api/v1/catalogue/facilities/?q=chairs&active=true&category=category-uuid');
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('sends nullable category clearing without technical identifiers', () => {
    service.updateFacility(7, { name: 'Chairs', category: null, description: '' }).subscribe();
    const request = http.expectOne('/api/v1/catalogue/facilities/7/');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ name: 'Chairs', category: null, description: '' });
    request.flush({});
  });

  it('uses impact, lifecycle and complete ordering contracts', () => {
    service.impact('layout', 'layout-uuid').subscribe();
    const impact = http.expectOne('/api/v1/catalogue/impact/layout/layout-uuid/');
    expect(impact.request.method).toBe('GET'); impact.flush({});
    service.lifecycle('layout', 'layout-uuid', 'deactivate', { reason: 'No longer used', confirm: true, expected_updated_at: '2026-12-04T10:00:00Z', impact_token: 'token' }).subscribe();
    const lifecycle = http.expectOne('/api/v1/catalogue/lifecycle/layout/layout-uuid/');
    expect(lifecycle.request.body.action).toBe('deactivate'); expect(lifecycle.request.body.impact_token).toBe('token'); lifecycle.flush({});
    service.reorder('layout-types', ['one', 'two']).subscribe();
    const reorder = http.expectOne('/api/v1/catalogue/layout-types/reorder/');
    expect(reorder.request.body).toEqual({ identifiers: ['one', 'two'] }); reorder.flush({ updated: 2 });
  });
});
