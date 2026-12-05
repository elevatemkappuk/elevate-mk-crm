import '@angular/compiler';

import { DOCUMENT } from '@angular/common';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import { AuthService } from '../auth/auth.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { StaffAccessService } from '../auth/staff-access.service';
import { API_CONFIG } from './api-config';
import { apiCredentialsInterceptor, csrfHeaderInterceptor, sessionExpiryInterceptor } from './auth-http.interceptors';

const apiBaseUrl = 'http://localhost:8000/api/v1';
const staffUser: AuthenticatedUser = {
  id: 7,
  email: 'ada@example.com',
  person: { id: 11, first_name: 'Ada', last_name: 'Lovelace', primary_email: 'ada@example.com' },
  staff_roles: ['CRM_ADMIN'],
};

describe('sessionExpiryInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let auth: AuthService;
  let mockDocument: Document;
  const router = { url: '/', navigateByUrl: vi.fn() };

  beforeEach(() => {
    router.navigateByUrl.mockReset();
    mockDocument = { cookie: '' } as Document;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiCredentialsInterceptor, csrfHeaderInterceptor, sessionExpiryInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl } },
        { provide: Router, useValue: router },
        { provide: DOCUMENT, useValue: mockDocument },
      ],
    });

    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('clears state and redirects once for an expired authenticated session', () => {
    auth.setAuthenticatedUser(staffUser);
    http.get(`${apiBaseUrl}/auth/me/`).subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/me/`);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.currentUser()).toBeNull();
    expect(auth.sessionExpiredMessage()).toContain('session expired');
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('does not treat an ordinary permission 403 as session expiry', () => {
    auth.setAuthenticatedUser(staffUser);
    http.get(`${apiBaseUrl}/people/`).subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${apiBaseUrl}/people/`);
    request.flush({ code: 'permission_denied' }, { status: 403, statusText: 'Forbidden' });

    expect(auth.currentUser()).toEqual(staffUser);
    expect(auth.sessionExpiredMessage()).toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('recognizes only the explicit expired-session 403 contract', () => {
    auth.setAuthenticatedUser(staffUser);
    http.get(`${apiBaseUrl}/people/`).subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${apiBaseUrl}/people/`);
    request.flush({ code: 'session_expired' }, { status: 403, statusText: 'Forbidden' });

    expect(auth.currentUser()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('clears staff access state when the projection receives a session 401', () => {
    const access = TestBed.inject(StaffAccessService);
    auth.setAuthenticatedUser(staffUser);
    access.refresh(staffUser).subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.currentUser()).toBeNull();
    expect(access.status()).toBe('unauthenticated');
    expect(router.navigateByUrl).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('keeps the authenticated user while ordinary projection 403 becomes forbidden state', () => {
    const access = TestBed.inject(StaffAccessService);
    auth.setAuthenticatedUser(staffUser);
    access.refresh(staffUser).subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`);
    request.flush({ code: 'permission_denied' }, { status: 403, statusText: 'Forbidden' });

    expect(auth.currentUser()).toEqual(staffUser);
    expect(access.status()).toBe('forbidden');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('bootstraps a missing token before dispatching a first-party unsafe request', () => {
    let requestError: unknown;
    http.post(`${apiBaseUrl}/staff/write/`, { value: 1 }).subscribe({ error: error => requestError = error });
    const bootstrap = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    bootstrap.flush({ detail: 'CSRF cookie set.', csrf_token: 'bootstrapped-token' });

    const mutation = httpTesting.expectOne(`${apiBaseUrl}/staff/write/`);
    expect(mutation.request.withCredentials).toBe(true);
    expect(mutation.request.headers.get('X-CSRFToken')).toBe('bootstrapped-token');
    mutation.flush({ saved: true });
    expect(requestError).toBeUndefined();
    expect(auth.csrfReady()).toBe(true);
  });

  it('does not dispatch an unsafe request if token bootstrap fails', () => {
    let requestError: unknown;
    http.patch(`${apiBaseUrl}/staff/write/`, {}).subscribe({ error: error => requestError = error });
    httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`).flush(
      { detail: 'Internal bootstrap detail' },
      { status: 503, statusText: 'Unavailable' },
    );

    httpTesting.expectNone(`${apiBaseUrl}/staff/write/`);
    expect(requestError).toMatchObject({ message: 'Secure request could not be prepared. Please try again.' });
    expect((requestError as Error).message).not.toContain('Internal bootstrap detail');
    expect(auth.csrfReady()).toBe(false);
  });

  it('rejects external-origin and API-path lookalikes without credentials or CSRF bootstrap', () => {
    const urls = [
      'https://localhost:8000/api/v1/staff/write/',
      'http://localhost:8000.evil.example/api/v1/staff/write/',
      'http://localhost:8000/api/v10/staff/write/',
    ];
    for (const url of urls) {
      http.post(url, {}).subscribe();
      const request = httpTesting.expectOne(url);
      expect(request.request.withCredentials).toBe(false);
      expect(request.request.headers.has('X-CSRFToken')).toBe(false);
      request.flush({});
    }
    httpTesting.expectNone(`${apiBaseUrl}/auth/csrf/`);
  });

  it('refreshes only for a CSRF-specific 403 and leaves retry explicit', () => {
    mockDocument.cookie = 'csrftoken=old-token';
    const errors: unknown[] = [];
    http.post(`${apiBaseUrl}/staff/write/`, { value: 1 }).subscribe({ error: error => errors.push(error) });
    http.post(`${apiBaseUrl}/staff/write/`, { value: 2 }).subscribe({ error: error => errors.push(error) });
    const mutations = httpTesting.match(`${apiBaseUrl}/staff/write/`);
    expect(mutations).toHaveLength(2);
    expect(mutations[0].request.headers.get('X-CSRFToken')).toBe('old-token');
    expect(mutations[1].request.headers.get('X-CSRFToken')).toBe('old-token');

    auth.bootstrapCsrf().subscribe({ error: () => undefined });
    const olderBootstrap = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mutations[0].flush({ detail: 'CSRF Failed: CSRF token missing or incorrect.' }, { status: 403, statusText: 'Forbidden' });
    const recovery = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mutations[1].flush({ detail: 'CSRF Failed: CSRF token missing or incorrect.' }, { status: 403, statusText: 'Forbidden' });
    httpTesting.expectNone(`${apiBaseUrl}/auth/csrf/`);
    recovery.flush({ detail: 'CSRF cookie set.', csrf_token: 'fresh-token' });
    olderBootstrap.flush({ detail: 'CSRF cookie set.', csrf_token: 'late-older-token' });

    httpTesting.expectNone(`${apiBaseUrl}/staff/write/`);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatchObject({ status: 403 });
    expect(errors[1]).toMatchObject({ status: 403 });

    let retrySucceeded = false;
    http.post(`${apiBaseUrl}/staff/write/`, { value: 1 }, { headers: { 'X-CSRFToken': 'caller-stale-token' } })
      .subscribe(() => retrySucceeded = true);
    const retry = httpTesting.expectOne(`${apiBaseUrl}/staff/write/`);
    expect(retry.request.headers.get('X-CSRFToken')).toBe('fresh-token');
    retry.flush({ saved: true });
    expect(retrySucceeded).toBe(true);
  });

  it('preserves FormData and lets the browser set its multipart Content-Type', () => {
    mockDocument.cookie = 'csrftoken=form-token';
    const body = new FormData();
    body.append('file', new Blob(['cover image'], { type: 'image/webp' }), 'cover.webp');
    http.post(`${apiBaseUrl}/events/5/media/`, body).subscribe();

    const request = httpTesting.expectOne(`${apiBaseUrl}/events/5/media/`);
    expect(request.request.body).toBe(body);
    expect(request.request.headers.get('Content-Type')).toBeNull();
    expect(request.request.headers.get('X-CSRFToken')).toBe('form-token');
    request.flush({ id: 10 });
  });

  it('does not refresh CSRF for an ordinary authorization 403', () => {
    mockDocument.cookie = 'csrftoken=valid-token';
    http.post(`${apiBaseUrl}/staff/write/`, {}).subscribe({ error: () => undefined });
    httpTesting.expectOne(`${apiBaseUrl}/staff/write/`).flush(
      { detail: 'You do not have permission to perform this action.' },
      { status: 403, statusText: 'Forbidden' },
    );
    httpTesting.expectNone(`${apiBaseUrl}/auth/csrf/`);
  });
});
