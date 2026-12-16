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

  it('uses the registration Person projection rather than the privacy target search', () => {
    service.searchRegistrationPeople(7, 'Helen').subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/registration/people/?q=Helen&page_size=25`);
    expect(request.request.method).toBe('GET');
    request.flush({ count: 1, next: null, previous: null, results: [{ id: 13, record_type: 'COMMUNITY', first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' }] });
  });

  it('posts the eligibility impact preview contract', () => {
    service.previewRegistrationEligibilityImpact(7, { expected_revision: 4, eligibility_policy: { require_active_membership: true } }).subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/registration/eligibility-impact/preview/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ expected_revision: 4, eligibility_policy: { require_active_membership: true } });
    request.flush({ event_id: 7, base_revision: 4, proposed_policy: { require_active_membership: true }, affected_count: 0, affected: [], impact_token: 'temporary-test-token', expires_in: 900 });
  });

  it('posts the explicit eligibility impact confirmation contract', () => {
    service.confirmRegistrationEligibilityImpact(7, { expected_revision: 4, eligibility_policy: { require_active_membership: true }, impact_token: 'temporary-test-token', confirm: true }).subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/registration/eligibility-impact/confirm/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.confirm).toBe(true);
    expect(request.request.body.impact_token).toBe('temporary-test-token');
    request.flush({ event_id: 7, config_revision: 5, affected_count: 2, cancelled_count: 2, tickets_revoked: 2, notifications_queued: 2 });
  });

  it('serializes participant search and all server-side filters together', () => {
    service.participants(7, { q: 'Helen', page: 2, page_size: 25, lifecycle: 'CONFIRMED', registration_method: 'STAFF', ticket_status: 'VALID' }).subscribe();
    const request = http.expectOne(request => request.url === `${apiBaseUrl}/events/7/participants/`);
    expect(request.request.params.get('q')).toBe('Helen');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('lifecycle')).toBe('CONFIRMED');
    expect(request.request.params.get('registration_method')).toBe('STAFF');
    expect(request.request.params.get('ticket_status')).toBe('VALID');
    request.flush({ count: 0, next: null, previous: null, results: [], summary: { total_going: 3, occupied_capacity: 3, capacity: 10, remaining_capacity: 7, pending_reconfirmations: 1 } });
  });

  it('uses the paginated Event activity contract with search and category filters', () => {
    service.listActivity(7, { page: 2, page_size: 25, q: 'ticket', category: 'TICKET_OPERATIONS' }).subscribe();
    const request = http.expectOne(request => request.url === `${apiBaseUrl}/events/7/activity/`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('page_size')).toBe('25');
    expect(request.request.params.get('q')).toBe('ticket');
    expect(request.request.params.get('category')).toBe('TICKET_OPERATIONS');
    request.flush({ count: 1, next: null, previous: null, results: [] });
  });

  it('posts rescheduling to the dedicated lifecycle endpoint with the staff reason', () => {
    service.reschedule(7, { start_at: '2027-01-10T10:00:00.000Z', end_at: '2027-01-10T12:00:00.000Z', timezone: 'Europe/London', reason: 'Replacement date confirmed' }).subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/reschedule/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.reason).toBe('Replacement date confirmed');
    request.flush({ id: 7, status: 'SCHEDULED' });
  });

  it('uses the agenda contract for retrieval, item mutation, deletion and publication', () => {
    service.getAgenda(7).subscribe();
    expect(http.expectOne(`${apiBaseUrl}/events/7/agenda/`).request.method).toBe('GET');

    service.createAgendaItem(7, { title: 'Opening', description: '', start_at: '2027-01-10T10:00:00.000Z', event_speaker_ids: [4], expected_agenda_revision: null }).subscribe();
    const created = http.expectOne(`${apiBaseUrl}/events/7/agenda/items/`);
    expect(created.request.method).toBe('POST');
    expect(created.request.body.expected_agenda_revision).toBeNull();
    created.flush({ item: { id: 9 }, agenda: { agenda_id: 3, event_id: 7, publication_status: 'DRAFT', revision: 1, items: [] } });

    service.updateAgendaItem(7, 9, { expected_revision: 1, title: 'Opening updated' }).subscribe();
    const updated = http.expectOne(`${apiBaseUrl}/events/7/agenda/items/9/`);
    expect(updated.request.method).toBe('PATCH');
    expect(updated.request.body).toEqual({ expected_revision: 1, title: 'Opening updated' });
    updated.flush({ item: { id: 9 }, agenda: { agenda_id: 3, event_id: 7, publication_status: 'DRAFT', revision: 2, items: [] } });

    service.removeAgendaItem(7, 9, { expected_revision: 2, expected_agenda_revision: 2, expected_agenda_publication_status: 'DRAFT', expected_agenda_item_count: 1, confirm_deletion: true }).subscribe();
    const removed = http.expectOne(`${apiBaseUrl}/events/7/agenda/items/9/remove/`);
    expect(removed.request.method).toBe('POST');
    expect(removed.request.body.confirm_deletion).toBe(true);
    removed.flush({ agenda_id: 3, event_id: 7, publication_status: 'DRAFT', revision: 3, items: [] });

    service.publishAgenda(7, 3).subscribe();
    const published = http.expectOne(`${apiBaseUrl}/events/7/agenda/publish/`);
    expect(published.request.body).toEqual({ expected_agenda_revision: 3, confirm: true });
    published.flush({ agenda_id: 3, event_id: 7, publication_status: 'PUBLISHED', revision: 4, items: [] });
  });

  it('posts the reschedule preview contract before a coordinated move', () => {
    service.previewAgendaReschedule(7, { start_at: '2027-01-11T10:00:00.000Z', end_at: '2027-01-11T12:00:00.000Z', timezone: 'Europe/London' }).subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/reschedule/preview/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.timezone).toBe('Europe/London');
    request.flush({ agenda_id: 3, agenda_revision: 4, publication_status: 'DRAFT', original_schedule: {}, proposed_schedule: {}, items: [] });
  });

  it('posts manual Event completion with the verified confirmation contract', () => {
    service.complete(7, { confirm_completion: true, justification: 'The Event finished and attendance was reconciled.', actual_end_at: '2027-01-10T12:05:00.000Z' }).subscribe();
    const request = http.expectOne(`${apiBaseUrl}/events/7/complete/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ confirm_completion: true, justification: 'The Event finished and attendance was reconciled.', actual_end_at: '2027-01-10T12:05:00.000Z' });
    request.flush({ id: 7, status: 'COMPLETED' });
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

  it('omits empty classification selections and serializes selected IDs as comma-separated values', () => {
    service.list({
      q: '', status: '', publication_status: '', format: '', visibility: '', category: null,
      categories: [], tags: [], series: null, from_date: '', to_date: '', ordering: 'start_at', page: 1, page_size: 25,
    }).subscribe();
    const empty = http.expectOne(request => request.url === `${apiBaseUrl}/events/`);
    expect(empty.request.params.has('categories')).toBe(false);
    expect(empty.request.params.has('tags')).toBe(false);
    empty.flush({ count: 0, next: null, previous: null, results: [] });

    service.list({
      q: '', status: '', publication_status: '', format: '', visibility: '', category: null,
      categories: [2, 5], tags: [7, 9], series: null, from_date: '', to_date: '', ordering: 'start_at', page: 2, page_size: 25,
    }).subscribe();
    const selected = http.expectOne(request => request.url === `${apiBaseUrl}/events/`);
    expect(selected.request.params.get('categories')).toBe('2,5');
    expect(selected.request.params.get('tags')).toBe('7,9');
    expect(selected.request.params.get('page')).toBe('2');
    selected.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('uses the same omission and serialization rules for Event Series classifications', () => {
    service.listSeries({ categories: [], tags: [] }).subscribe();
    const empty = http.expectOne(`${apiBaseUrl}/event-series/`);
    expect(empty.request.params.keys()).toEqual([]);
    empty.flush([]);

    service.listSeries({ categories: [3, 4], tags: [8] }).subscribe();
    const selected = http.expectOne(request => request.url === `${apiBaseUrl}/event-series/`);
    expect(selected.request.params.get('categories')).toBe('3,4');
    expect(selected.request.params.get('tags')).toBe('8');
    selected.flush([]);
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
