import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '../http/api-config';
import { SpeakerService } from './speaker.service';

describe('SpeakerService detail contracts', () => {
  let service: SpeakerService; let http: HttpTestingController;
  beforeEach(() => { TestBed.configureTestingModule({ providers: [SpeakerService, provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }] }); service = TestBed.inject(SpeakerService); http = TestBed.inject(HttpTestingController); });
  afterEach(() => http.verify());
  it('uses dedicated detail, assignments and activity routes', () => { service.get(4).subscribe(); expect(http.expectOne('/api/v1/speakers/4/').request.method).toBe('GET'); service.assignments(4).subscribe(); expect(http.expectOne('/api/v1/speakers/4/assignments/').request.method).toBe('GET'); service.activity(4).subscribe(); expect(http.expectOne('/api/v1/speakers/4/activity/').request.method).toBe('GET'); });
  it('sends revision metadata through dedicated mutation routes', () => { service.update(4, { job_title: 'Director', expected_revision: 3 }).subscribe(); const update = http.expectOne('/api/v1/speakers/4/'); expect(update.request.method).toBe('PATCH'); expect(update.request.body).toEqual({ job_title: 'Director', expected_revision: 3 }); service.lifecycle(4, 'archive', 4).subscribe(); const lifecycle = http.expectOne('/api/v1/speakers/4/lifecycle/'); expect(lifecycle.request.body).toEqual({ action: 'archive', expected_revision: 4 }); service.removePhoto(4, 5).subscribe(); const photo = http.expectOne('/api/v1/speakers/4/photo/'); expect(photo.request.method).toBe('DELETE'); expect(photo.request.body).toEqual({ expected_revision: 5 }); });
});
