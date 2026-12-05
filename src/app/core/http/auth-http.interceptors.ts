import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

import { AuthService } from '../auth/auth.service';
import { API_CONFIG } from './api-config';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isApiRequest(url: string, apiBaseUrl: string): boolean {
  try {
    const base = new URL(apiBaseUrl);
    const request = new URL(url, base);
    const basePath = base.pathname.replace(/\/+$/, '') || '/';
    return request.origin === base.origin
      && (basePath === '/' || request.pathname === basePath || request.pathname.startsWith(`${basePath}/`));
  } catch {
    return false;
  }
}

function isPublicAuthenticationRequest(url: string, apiBaseUrl: string): boolean {
  if (!isApiRequest(url, apiBaseUrl)) {
    return true;
  }

  let path: string;
  try {
    const base = new URL(apiBaseUrl);
    const request = new URL(url, base);
    const basePath = base.pathname.replace(/\/+$/, '');
    path = request.pathname.slice(basePath.length) || '/';
  } catch {
    return false;
  }
  return [
    '/auth/csrf/',
    '/auth/login/',
    '/auth/password-reset/',
    '/auth/password-reset/confirm/',
  ].some((publicPath) => path === publicPath);
}

function isExpiredSessionResponse(error: HttpErrorResponse): boolean {
  if (error.status === 401) {
    return true;
  }

  if (error.status !== 403 || !error.error || typeof error.error !== 'object') {
    return false;
  }

  return (error.error as Record<string, unknown>)['code'] === 'session_expired';
}

function isCsrfRejection(error: HttpErrorResponse): boolean {
  if (error.status !== 403 || !error.error || typeof error.error !== 'object') return false;
  const detail = (error.error as Record<string, unknown>)['detail'];
  return typeof detail === 'string' && detail.startsWith('CSRF Failed:');
}

export const apiCredentialsInterceptor: HttpInterceptorFn = (request, next) => {
  const { apiBaseUrl } = inject(API_CONFIG);

  if (!isApiRequest(request.url, apiBaseUrl)) {
    return next(request);
  }

  return next(request.clone({ withCredentials: true }));
};

export const csrfHeaderInterceptor: HttpInterceptorFn = (request, next) => {
  const { apiBaseUrl } = inject(API_CONFIG);

  if (!isApiRequest(request.url, apiBaseUrl) || !UNSAFE_METHODS.has(request.method)) {
    return next(request);
  }

  const auth = inject(AuthService);
  const dispatch = (token: string) => next(request.clone({ headers: request.headers.set('X-CSRFToken', token) }));
  const response$ = auth.ensureCsrfToken().pipe(switchMap(dispatch));

  return response$.pipe(
    catchError((error: HttpErrorResponse) => {
      if (!isCsrfRejection(error)) return throwError(() => error);

      // Refresh for a later, explicit caller retry. Never replay a state-changing request here.
      return auth.refreshCsrfToken().pipe(
        catchError(() => of(null)),
        switchMap(() => throwError(() => error)),
      );
    }),
  );
};

export const sessionExpiryInterceptor: HttpInterceptorFn = (request, next) => {
  const { apiBaseUrl } = inject(API_CONFIG);
  const auth = inject(AuthService);
  const router = inject(Router, { optional: true });

  if (isPublicAuthenticationRequest(request.url, apiBaseUrl)) {
    return next(request);
  }

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (auth.currentUser() && isExpiredSessionResponse(error)) {
        const shouldRedirect = auth.handleSessionExpired();
        if (shouldRedirect && router && !router.url.startsWith('/login')) {
          void router.navigateByUrl('/login');
        }
      }

      return throwError(() => error);
    }),
  );
};
