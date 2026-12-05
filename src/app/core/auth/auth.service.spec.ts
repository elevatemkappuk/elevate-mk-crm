import '@angular/compiler';

import { DOCUMENT } from '@angular/common';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { apiCredentialsInterceptor, csrfHeaderInterceptor } from '../http/auth-http.interceptors';
import { API_CONFIG } from '../http/api-config';
import { AuthenticatedUser } from './auth.types';
import { AuthService } from './auth.service';

const apiBaseUrl = 'http://localhost:8000/api/v1';

const staffUser: AuthenticatedUser = {
  id: 7,
  email: 'ada@example.com',
  person: {
    id: 11,
    first_name: 'Ada',
    last_name: 'Lovelace',
    primary_email: 'ada@example.com',
  },
  staff_roles: ['CRM_ADMIN'],
};

describe('AuthService', () => {
  let authService: AuthService;
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let mockDocument: Document;

  beforeEach(() => {
    mockDocument = { cookie: '' } as Document;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiCredentialsInterceptor, csrfHeaderInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl } },
        { provide: DOCUMENT, useValue: mockDocument },
      ],
    });

    authService = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('restores the current user on initialization', async () => {
    const initializePromise = authService.initialize();

    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/me/`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush(staffUser);

    const accessRequest = httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`);
    expect(accessRequest.request.method).toBe('GET');
    expect(accessRequest.request.withCredentials).toBe(true);
    accessRequest.flush({ capability_codes: [], policy_version: 2 });

    expect(authService.csrfReady()).toBe(false);
    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    expect(csrfRequest.request.method).toBe('GET');
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'restored-session-token' });

    await initializePromise;

    expect(authService.authInitialized()).toBe(true);
    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.currentUser()).toEqual(staffUser);
    expect(authService.csrfReady()).toBe(true);
  });

  it('treats a 401 me response as unauthenticated', async () => {
    const initializePromise = authService.initialize();

    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/me/`);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });

    await initializePromise;

    expect(authService.authInitialized()).toBe(true);
    expect(authService.isAuthenticated()).toBe(false);
    expect(authService.currentUser()).toBeNull();
    httpTesting.expectNone(`${apiBaseUrl}/auth/csrf/`);
  });

  it('keeps restored read access available when startup CSRF bootstrap fails', async () => {
    const initializePromise = authService.initialize();
    httpTesting.expectOne(`${apiBaseUrl}/auth/me/`).flush(staffUser);
    httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`).flush({ capability_codes: [], policy_version: 2 });
    httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`).flush({}, { status: 503, statusText: 'Unavailable' });

    await initializePromise;

    expect(authService.authInitialized()).toBe(true);
    expect(authService.currentUser()).toEqual(staffUser);
    expect(authService.csrfReady()).toBe(false);
  });

  it('shares one in-flight CSRF bootstrap and rejects empty bootstrap tokens', () => {
    const first: string[] = [];
    const second: string[] = [];
    authService.bootstrapCsrf().subscribe(({ csrf_token }) => first.push(csrf_token));
    authService.bootstrapCsrf().subscribe(({ csrf_token }) => second.push(csrf_token));

    const requests = httpTesting.match(`${apiBaseUrl}/auth/csrf/`);
    expect(requests).toHaveLength(1);
    requests[0].flush({ detail: 'CSRF cookie set.', csrf_token: 'shared-token' });
    expect(first).toEqual(['shared-token']);
    expect(second).toEqual(['shared-token']);
    expect(authService.csrfReady()).toBe(true);

    let bootstrapError: unknown;
    authService.refreshCsrfToken().subscribe({ error: error => bootstrapError = error });
    httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`).flush({ detail: 'CSRF cookie set.', csrf_token: '  ' });
    expect(bootstrapError).toBeInstanceOf(Error);
    expect(authService.csrfReady()).toBe(false);
  });

  it('bootstraps CSRF then logs in with normalized email and current CSRF header', () => {
    const localStorageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const sessionStorageSpy = vi.spyOn(Storage.prototype, 'setItem');

    authService.login({ email: '  Ada@Example.com ', password: 'secret' }).subscribe((user) => {
      expect(user).toEqual(staffUser);
    });

    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    expect(csrfRequest.request.method).toBe('GET');
    expect(csrfRequest.request.withCredentials).toBe(true);
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'test-token' });

    const loginRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/login/`);
    expect(loginRequest.request.method).toBe('POST');
    expect(loginRequest.request.withCredentials).toBe(true);
    expect(loginRequest.request.headers.get('X-CSRFToken')).toBe('test-token');
    expect(loginRequest.request.body).toEqual({
      email: 'ada@example.com',
      password: 'secret',
    });
    loginRequest.flush(staffUser);

    const refreshedCsrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    expect(refreshedCsrfRequest.request.method).toBe('GET');
    expect(refreshedCsrfRequest.request.withCredentials).toBe(true);
    refreshedCsrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'post-login-token' });

    const accessRequest = httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`);
    accessRequest.flush({ capability_codes: [], policy_version: 2 });

    http.post(`${apiBaseUrl}/members/`, {}).subscribe();
    const memberRequest = httpTesting.expectOne(`${apiBaseUrl}/members/`);
    expect(memberRequest.request.headers.get('X-CSRFToken')).toBe('post-login-token');
    memberRequest.flush({});

    expect(authService.currentUser()).toEqual(staffUser);
    expect(localStorageSpy).not.toHaveBeenCalled();
    expect(sessionStorageSpy).not.toHaveBeenCalled();
  });

  it('sets login state before subscribers evaluate route authorization', () => {
    let currentUserDuringNext: AuthenticatedUser | null = null;
    let routeDuringNext = '';

    authService.login({ email: 'ada@example.com', password: 'secret' }).subscribe((user) => {
      currentUserDuringNext = authService.currentUser();
      routeDuringNext = authService.getAuthorizedRoute(user);
    });

    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mockDocument.cookie = 'csrftoken=test-token';
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'test-token' });

    const loginRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/login/`);
    loginRequest.flush(staffUser);

    const refreshedCsrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    refreshedCsrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'post-login-token' });

    const accessRequest = httpTesting.expectOne(`${apiBaseUrl}/staff/access/me/`);
    accessRequest.flush({ capability_codes: [], policy_version: 2 });

    expect(currentUserDuringNext).toEqual(staffUser);
    expect(routeDuringNext).toBe('/');
  });

  it('normalizes missing staff roles to an empty array before route evaluation', () => {
    const loginUser = {
      ...staffUser,
      staff_roles: undefined as unknown as string[],
    };
    let currentUserDuringNext: AuthenticatedUser | null = null;
    let routeDuringNext = '';

    authService.login({ email: 'ada@example.com', password: 'secret' }).subscribe((user) => {
      currentUserDuringNext = authService.currentUser();
      routeDuringNext = authService.getAuthorizedRoute(user);
    });

    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mockDocument.cookie = 'csrftoken=test-token';
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'test-token' });

    const loginRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/login/`);
    loginRequest.flush(loginUser);

    const refreshedCsrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    refreshedCsrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'post-login-token' });

    expect(currentUserDuringNext).toEqual({
      ...staffUser,
      staff_roles: [],
    });
    expect(routeDuringNext).toBe('/access-denied');
  });

  it('clears the current user on logout without storing session tokens', () => {
    const localStorageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const sessionStorageSpy = vi.spyOn(Storage.prototype, 'setItem');

    authService.setCurrentUserForTest(staffUser);
    mockDocument.cookie = 'csrftoken=rotated-token';

    authService.logout().subscribe();

    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    expect(csrfRequest.request.method).toBe('GET');
    expect(csrfRequest.request.withCredentials).toBe(true);
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'rotated-token' });

    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/logout/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRFToken')).toBe('rotated-token');
    expect(request.request.body).toBeNull();
    request.flush({});

    expect(authService.currentUser()).toBeNull();
    expect(authService.csrfReady()).toBe(false);
    expect(localStorageSpy).not.toHaveBeenCalled();
    expect(sessionStorageSpy).not.toHaveBeenCalled();
  });

  it('does not clear client auth state until the logout observable is subscribed', () => {
    authService.setCurrentUserForTest(staffUser);

    const logout = authService.logout();

    expect(authService.currentUser()).toEqual(staffUser);
    logout.subscribe({ error: () => undefined });
    expect(authService.currentUser()).toBeNull();

    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'logout-token' });
    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/logout/`);
    expect(request.request.headers.get('X-CSRFToken')).toBe('logout-token');
    request.flush({});
  });

  it('does not let an obsolete bootstrap overwrite the token established by logout', () => {
    authService.setCurrentUserForTest(staffUser);
    authService.bootstrapCsrf().subscribe({ error: () => undefined });
    const obsolete = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);

    authService.logout().subscribe({ error: () => undefined });
    const current = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    current.flush({ detail: 'CSRF cookie set.', csrf_token: 'logout-current-token' });
    const logoutRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/logout/`);
    expect(logoutRequest.request.headers.get('X-CSRFToken')).toBe('logout-current-token');
    logoutRequest.flush({});

    obsolete.flush({ detail: 'CSRF cookie set.', csrf_token: 'obsolete-token' });
    let tokenAfterObsoleteResponse: string | undefined;
    authService.ensureCsrfToken().subscribe(token => tokenAfterObsoleteResponse = token);
    expect(tokenAfterObsoleteResponse).toBeUndefined();
    const followup = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    followup.flush({ detail: 'CSRF cookie set.', csrf_token: 'post-logout-token' });
    expect(tokenAfterObsoleteResponse).toBe('post-logout-token');
  });

  it('does not let an obsolete bootstrap overwrite a switched account token', () => {
    authService.setAuthenticatedUser(staffUser);
    authService.bootstrapCsrf().subscribe({ error: () => undefined });
    const obsoleteRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);

    authService.setAuthenticatedUser({ ...staffUser, id: staffUser.id + 1 });
    let tokenAfterSwitch: string | undefined;
    authService.ensureCsrfToken().subscribe(token => tokenAfterSwitch = token);
    const currentRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    currentRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'switched-account-token' });
    obsoleteRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'obsolete-account-token' });

    expect(tokenAfterSwitch).toBe('switched-account-token');
    let subsequentToken: string | undefined;
    authService.ensureCsrfToken().subscribe(token => subsequentToken = token);
    expect(subsequentToken).toBe('switched-account-token');
  });

  it('keeps CSRF tokens isolated to their AuthService injector', () => {
    authService.bootstrapCsrf().subscribe();
    httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`).flush({ detail: 'CSRF cookie set.', csrf_token: 'first-injector-token' });
    httpTesting.verify();

    TestBed.resetTestingModule();
    mockDocument = { cookie: '' } as Document;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiCredentialsInterceptor, csrfHeaderInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl } },
        { provide: DOCUMENT, useValue: mockDocument },
      ],
    });
    authService = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);

    http.post(`${apiBaseUrl}/staff/write/`, {}).subscribe();
    const bootstrap = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    bootstrap.flush({ detail: 'CSRF cookie set.', csrf_token: 'second-injector-token' });
    const request = httpTesting.expectOne(`${apiBaseUrl}/staff/write/`);
    expect(request.request.headers.get('X-CSRFToken')).toBe('second-injector-token');
    expect(request.request.headers.get('X-CSRFToken')).not.toBe('first-injector-token');
    request.flush({});
  });

  it('adds withCredentials only for configured API requests', () => {
    const http = TestBed.inject(HttpClient);

    http.get('https://example.com/health').subscribe();

    const request = httpTesting.expectOne('https://example.com/health');
    expect(request.request.withCredentials).toBe(false);
    request.flush({});
  });

  it('requests password reset through the public auth endpoint without persisting reset state', () => {
    const localStorageSpy = vi.spyOn(Storage.prototype, 'setItem');
    authService.requestPasswordReset({ email: ' ADA@EXAMPLE.COM ' }).subscribe();
    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mockDocument.cookie = 'csrftoken=test-token';
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'test-token' });
    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/password-reset/`);
    expect(request.request.body).toEqual({ email: 'ada@example.com' });
    request.flush({ detail: 'If an account exists for that email address, password reset instructions have been sent.' });
    expect(localStorageSpy).not.toHaveBeenCalled();
  });

  it('confirms password reset with route-supplied uid and token only in the request payload', () => {
    authService.confirmPasswordReset({ uid: 'uid', token: 'token', new_password: 'Password-123!', confirm_password: 'Password-123!' }).subscribe();
    const csrfRequest = httpTesting.expectOne(`${apiBaseUrl}/auth/csrf/`);
    mockDocument.cookie = 'csrftoken=test-token';
    csrfRequest.flush({ detail: 'CSRF cookie set.', csrf_token: 'test-token' });
    const request = httpTesting.expectOne(`${apiBaseUrl}/auth/password-reset/confirm/`);
    expect(request.request.body.token).toBe('token');
    request.flush({ detail: 'Your password has been reset successfully.' });
  });
});
