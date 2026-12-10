import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_CONFIG } from '../http/api-config';
import { SponsorsService } from './sponsors.service';

describe('SponsorsService', () => {
  let service: SponsorsService;
  let http: HttpTestingController;
  const base = '/api/v1';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: base } }],
    });
    service = TestBed.inject(SponsorsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('serializes the supported directory query contract', () => {
    service.list({ q: 'acme', sponsor_type: 'ORGANIZATION', classification: '', lifecycle: 'active', ordering: '-name', page: 2, page_size: 50 }).subscribe();
    const request = http.expectOne(request => request.url === `${base}/sponsors/`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('q')).toBe('acme');
    expect(request.request.params.get('sponsor_type')).toBe('ORGANIZATION');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('page_size')).toBe('50');
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('unwraps the paginated historical recognition response for the page component', () => {
    let result: unknown;
    service.historicalRecognitions().subscribe(value => { result = value; });
    const request = http.expectOne(`${base}/historical-sponsor-recognitions/?page=1&page_size=25`);
    expect(request.request.method).toBe('GET');
    request.flush({ count: 0, next: null, previous: null, results: [] });
    expect(result).toEqual({ count: 0, next: null, previous: null, results: [] });
  });

  it('dispatches contextual Event and Event Series sponsorship requests', () => {
    service.eventSponsorships(24).subscribe();
    const eventRequest = http.expectOne(`${base}/events/24/sponsorships/`);
    expect(eventRequest.request.method).toBe('GET');
    eventRequest.flush([]);

    service.eventSeriesSponsorships(9).subscribe();
    const seriesRequest = http.expectOne(`${base}/event-series/9/sponsorships/`);
    expect(seriesRequest.request.method).toBe('GET');
    seriesRequest.flush([]);
  });

  it('requests the backend-authoritative Sponsor reporting projection for a custom period', () => {
    service.dashboard('custom', undefined, '2026-04-01', '2026-04-30').subscribe();
    const request = http.expectOne(`${base}/sponsors/dashboard/?period=custom&start_date=2026-04-01&end_date=2026-04-30`);
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('sends arrangement document replacement with both protected revisions', () => {
    const file = new File(['%PDF-1.7'], 'replacement.pdf', { type: 'application/pdf' });
    service.updateArrangementDocument(12, 8, { expected_revision: 3, expected_arrangement_revision: 9, original_filename: 'signed-agreement.pdf', file }).subscribe();
    const request = http.expectOne(`${base}/sponsors/arrangements/12/documents/8/`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body.get('expected_revision')).toBe('3');
    expect(request.request.body.get('expected_arrangement_revision')).toBe('9');
    expect(request.request.body.get('original_filename')).toBe('signed-agreement.pdf');
    expect(request.request.body.get('file')).toBe(file);
    request.flush({ id: 8 });
  });

  it('does not send the parent revision field when creating a child record', () => {
    service.createArrangementChild(12, 'contributions', { expected_revision: 3, expected_arrangement_revision: 9, description: 'Workshop', status: 'AGREED' }).subscribe();
    const request = http.expectOne(`${base}/sponsors/arrangements/12/contributions/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ expected_revision: 3, description: 'Workshop', status: 'AGREED' });
    request.flush({ id: 4 });
  });

  it('requests paginated arrangement activity from the contextual endpoint', () => {
    service.arrangementActivity(12, 2).subscribe();
    const request = http.expectOne(`${base}/sponsors/arrangements/12/activity/?page=2&page_size=25`);
    expect(request.request.method).toBe('GET');
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('posts arrangement public recognition authorisation with the protected revision and justification', () => {
    service.authorizeArrangementPublicRecognition(12, { expected_revision: 7, justification: 'Confirmed the Sponsor approval.' }).subscribe();
    const request = http.expectOne(`${base}/sponsors/arrangements/12/public-recognition/authorize/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ expected_revision: 7, justification: 'Confirmed the Sponsor approval.' });
    request.flush({ arrangement_id: 12, revision: 8, operation: 'AUTHORISE', recognition_count: 1, recognitions: [] });
  });

  it('posts arrangement public recognition withdrawal with the protected revision and justification', () => {
    service.withdrawArrangementPublicRecognition(12, { expected_revision: 8, justification: 'The public recognition approval was withdrawn.' }).subscribe();
    const request = http.expectOne(`${base}/sponsors/arrangements/12/public-recognition/withdraw/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ expected_revision: 8, justification: 'The public recognition approval was withdrawn.' });
    request.flush({ arrangement_id: 12, revision: 9, operation: 'WITHDRAW', recognition_count: 1, recognitions: [] });
  });

  it('sends only backend-supported historical correction fields', () => {
    service.correctHistoricalRecognition(4, { expected_revision: 6, justification: 'Verified the archived Event record.', public_recognition_authorized: true, recognition_withdrawn: false }).subscribe();
    const request = http.expectOne(`${base}/historical-sponsor-recognitions/4/correct/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ expected_revision: 6, justification: 'Verified the archived Event record.', public_recognition_authorized: true, recognition_withdrawn: false });
    request.flush({ id: 4, revision: 7, public_recognition_authorized: true, recognition_withdrawn: false });
  });
});

