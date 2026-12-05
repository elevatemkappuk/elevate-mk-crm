import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { defer, firstValueFrom, Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, tap } from 'rxjs/operators';

import { API_CONFIG } from '../http/api-config';
import { hasStaffCrmAccess, hasStaffManagementAccess as hasStaffManagementAuthority, isCrmAdmin } from './auth-access';
import { AuthenticatedUser, CsrfBootstrapResponse, DetailResponse, LoginCredentials, PasswordResetConfirmRequest, PasswordResetRequest } from './auth.types';
import { StaffAccessService } from './staff-access.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly document = inject(DOCUMENT);
  private readonly staffAccess = inject(StaffAccessService);

  private readonly currentUserState = signal<AuthenticatedUser | null>(null);
  private readonly initializedState = signal(false);
  private readonly csrfReadyState = signal(false);
  private readonly sessionExpiredMessageState = signal<string | null>(null);
  private sessionExpiryHandled = false;
  private csrfToken: string | null = null;
  private csrfBootstrapRequired = false;
  private csrfEpoch = 0;
  private csrfBootstrapInFlight: { epoch: number; request: Observable<CsrfBootstrapResponse> } | null = null;
  private csrfRecoveryInFlight: { epoch: number; request: Observable<CsrfBootstrapResponse> } | null = null;

  readonly currentUser = this.currentUserState.asReadonly();
  readonly authInitialized = this.initializedState.asReadonly();
  readonly csrfReady = this.csrfReadyState.asReadonly();
  readonly sessionExpiredMessage = this.sessionExpiredMessageState.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly hasStaffAccess = computed(() => hasStaffCrmAccess(this.currentUser()));
  readonly hasStaffManagementAccess = computed(() => hasStaffManagementAuthority(this.currentUser()));
  readonly isCrmAdmin = computed(() => isCrmAdmin(this.currentUser()));
  readonly hasPrivacyAdministration = computed(() => this.staffAccess.hasCapability('STAFF_CAPABILITY_ADMIN'));
  readonly hasPrivacyAuditRead = computed(() => this.staffAccess.hasCapability('PRIVACY_AUDIT_READ'));
  readonly hasLegalHoldAdministration = computed(() => this.staffAccess.hasCapability('LEGAL_HOLD_ADMIN'));

  async initialize(): Promise<void> {
    await firstValueFrom(
      this.loadCurrentUser().pipe(
        switchMap((user) => user
          ? this.bootstrapCsrf().pipe(catchError(() => of(null)), map(() => void 0))
          : of(void 0)),
        catchError(() => of(null)),
        map(() => void 0),
      ),
    );
    this.initializedState.set(true);
  }

  bootstrapCsrf(): Observable<CsrfBootstrapResponse> {
    const epoch = this.csrfEpoch;
    if (this.csrfBootstrapInFlight?.epoch === epoch) return this.csrfBootstrapInFlight.request;
    this.csrfBootstrapRequired = true;
    this.csrfReadyState.set(false);

    let request: Observable<CsrfBootstrapResponse>;
    request = this.http.get<CsrfBootstrapResponse>(this.buildUrl('/auth/csrf/')).pipe(
      map((response) => {
        if (typeof response?.csrf_token !== 'string' || !response.csrf_token.trim()) {
          throw new Error('CSRF bootstrap returned no usable token.');
        }
        return response;
      }),
      tap(({ csrf_token }) => {
        if (epoch === this.csrfEpoch) {
          this.csrfToken = csrf_token;
          this.csrfBootstrapRequired = false;
          this.csrfReadyState.set(true);
        }
      }),
      map((response) => {
        if (epoch !== this.csrfEpoch) throw new Error('CSRF bootstrap belongs to an obsolete authentication context.');
        return response;
      }),
      catchError(() => throwError(() => new Error('Secure request could not be prepared. Please try again.'))),
      finalize(() => {
        if (this.csrfBootstrapInFlight?.request === request) this.csrfBootstrapInFlight = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.csrfBootstrapInFlight = { epoch, request };
    return request;
  }

  ensureCsrfToken(): Observable<string> {
    const token = this.csrfBootstrapRequired ? null : this.csrfToken ?? readCsrfCookie(this.document);
    if (token) {
      this.csrfToken = token;
      this.csrfReadyState.set(true);
      return of(token);
    }
    return this.bootstrapCsrf().pipe(map(({ csrf_token }) => csrf_token));
  }

  refreshCsrfToken(): Observable<CsrfBootstrapResponse> {
    if (this.csrfRecoveryInFlight?.epoch === this.csrfEpoch) return this.csrfRecoveryInFlight.request;

    this.invalidateCsrfContext();
    const epoch = this.csrfEpoch;
    let request: Observable<CsrfBootstrapResponse>;
    request = this.bootstrapCsrf().pipe(
      finalize(() => {
        if (this.csrfRecoveryInFlight?.request === request) this.csrfRecoveryInFlight = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.csrfRecoveryInFlight = { epoch, request };
    return request;
  }

  login(credentials: LoginCredentials): Observable<AuthenticatedUser> {
    this.sessionExpiryHandled = false;
    this.sessionExpiredMessageState.set(null);
    const payload = {
      email: normalizeEmail(credentials.email),
      password: credentials.password,
    };

    return this.bootstrapCsrf().pipe(
      switchMap(() =>
        this.http.post<AuthenticatedUser>(this.buildUrl('/auth/login/'), payload),
      ),
      switchMap((user) => {
        const normalizedUser = normalizeAuthenticatedUser(user);
        this.setAuthenticatedUser(normalizedUser);
        return this.bootstrapCsrf().pipe(
          switchMap(() => this.refreshStaffAccess(normalizedUser)),
        );
      }),
    );
  }

  loadCurrentUser(): Observable<AuthenticatedUser | null> {
    return this.http.get<AuthenticatedUser>(this.buildUrl('/auth/me/')).pipe(
      tap((user) => this.setAuthenticatedUser(user)),
      switchMap((user) => this.refreshStaffAccess(user)),
      catchError((error: { status?: number }) => {
        if (error.status === 401) {
          this.clearUserState();
          return of(null);
        }

        throw error;
      }),
    );
  }

  logout(): Observable<void> {
    return defer(() => {
      this.clearUserState();
      return this.bootstrapCsrf().pipe(
        switchMap(() => this.http.post<void>(this.buildUrl('/auth/logout/'), null)),
        tap(() => this.invalidateCsrfContext()),
        catchError((error) => {
          this.invalidateCsrfContext();
          return throwError(() => error);
        }),
      );
    });
  }

  requestPasswordReset(request: PasswordResetRequest): Observable<DetailResponse> {
    return this.bootstrapCsrf().pipe(switchMap(() => this.http.post<DetailResponse>(
      this.buildUrl('/auth/password-reset/'), { email: normalizeEmail(request.email) },
    )));
  }

  confirmPasswordReset(request: PasswordResetConfirmRequest): Observable<DetailResponse> {
    return this.bootstrapCsrf().pipe(switchMap(() => this.http.post<DetailResponse>(
      this.buildUrl('/auth/password-reset/confirm/'), request,
    )));
  }

  setAuthenticatedUser(user: AuthenticatedUser): void {
    const normalizedUser = normalizeAuthenticatedUser(user);
    const currentUser = this.currentUserState();
    if (currentUser && currentUser.id !== normalizedUser.id) this.invalidateCsrfContext();
    this.staffAccess.selectAccount(normalizedUser.id);
    this.currentUserState.set(normalizedUser);
  }

  clearUserState(): void {
    this.invalidateCsrfContext();
    this.staffAccess.clearUnauthenticated();
    this.currentUserState.set(null);
  }

  handleSessionExpired(): boolean {
    if (this.sessionExpiryHandled) {
      return false;
    }

    this.sessionExpiryHandled = true;
    this.clearUserState();
    this.sessionExpiredMessageState.set(
      'Your staff session expired. Sign in again to continue. Unsaved changes may not have been saved.',
    );
    return true;
  }

  getAuthorizedRoute(user: AuthenticatedUser | null = this.currentUser()): string {
    if (!user) {
      return '/login';
    }

    if (hasStaffCrmAccess(user)) return '/';
    return hasStaffManagementAuthority(user) ? '/staff-management' : '/access-denied';
  }

  canAccessAdministration(user: AuthenticatedUser | null = this.currentUser()): boolean {
    return isCrmAdmin(user);
  }

  setCurrentUserForTest(user: AuthenticatedUser | null): void {
    this.currentUserState.set(user ? normalizeAuthenticatedUser(user) : null);
  }

  private buildUrl(path: string): string {
    return `${this.apiConfig.apiBaseUrl}${path}`;
  }

  private invalidateCsrfContext(): void {
    this.csrfEpoch += 1;
    this.csrfToken = null;
    this.csrfBootstrapRequired = true;
    this.csrfReadyState.set(false);
    this.csrfBootstrapInFlight = null;
    this.csrfRecoveryInFlight = null;
  }

  private refreshStaffAccess(user: AuthenticatedUser): Observable<AuthenticatedUser> {
    return this.staffAccess.refresh(user).pipe(
      map(() => user),
      catchError((error: { status?: number }) =>
        error.status === 401 ? throwError(() => error) : of(user),
      ),
    );
  }
}

function readCsrfCookie(document: Document): string | null {
  const value = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('csrftoken='));
  if (!value) return null;
  try {
    const token = decodeURIComponent(value.slice('csrftoken='.length));
    return token.trim() ? token : null;
  } catch {
    return null;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeAuthenticatedUser(user: AuthenticatedUser): AuthenticatedUser {
  return {
    ...user,
    staff_roles: Array.isArray(user.staff_roles) ? user.staff_roles : [],
  };
}
