import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

import { API_CONFIG } from '../http/api-config';
import { ProtectedMediaAccess, ProtectedMediaError } from './protected-media.types';

@Injectable({ providedIn: 'root' })
export class ProtectedMediaService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly config = inject(API_CONFIG);

  /** Nothing is retained: retry, reopen and each export obtain a new grant. */
  load(accessUrl: string, streamUrl: string, signal: AbortSignal): Promise<ArrayBuffer> {
    return this.retrieve(accessUrl, streamUrl, signal);
  }

  load$(accessUrl: string, streamUrl: string, signal?: AbortSignal): Observable<ArrayBuffer> {
    return new Observable(subscriber => {
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) controller.abort();
      void this.load(accessUrl, streamUrl, controller.signal).then(
        data => { subscriber.next(data); subscriber.complete(); },
        error => subscriber.error(error),
      );
      return () => { signal?.removeEventListener('abort', abort); controller.abort(); };
    });
  }

  private async retrieve(accessUrl: string, streamUrl: string, signal: AbortSignal): Promise<ArrayBuffer> {
    signal.throwIfAborted();
    const expectedStream = this.apiUrl(streamUrl);
    const endpoint = this.apiUrl(accessUrl);
    if (endpoint.href !== expectedStream.href.replace(/\/preview\/$/, '/access/') || !expectedStream.pathname.endsWith('/preview/')) {
      throw new ProtectedMediaError();
    }
    const access = await this.response(this.http.get<ProtectedMediaAccess>(endpoint.href, {
      // This client uses XHR: cache prevention belongs to the canonical API response.
      transferCache: false,
    }), signal);
    signal.throwIfAborted();
    if (!access || typeof access.url !== 'string') throw new ProtectedMediaError();
    if (access.delivery === 'api-stream') {
      const url = this.apiUrl(access.url);
      if (url.href !== expectedStream.href || access.expires_in !== null) throw new ProtectedMediaError();
      return this.bytes(url, 'include', signal);
    }
    if (access.delivery !== 'signed-url' || !Number.isInteger(access.expires_in) || access.expires_in < 1 || access.expires_in > 300) {
      throw new ProtectedMediaError();
    }
    let url: URL;
    try { url = new URL(access.url); } catch { throw new ProtectedMediaError(); }
    if (url.protocol !== 'https:' || url.username || url.password || url.hash
      || !(this.config.mediaStorageOrigins ?? []).some(origin => origin === url.origin)) {
      throw new ProtectedMediaError();
    }
    return this.bytes(url, 'omit', signal);
  }

  private async bytes(url: URL, credentials: 'include' | 'omit', signal: AbortSignal): Promise<ArrayBuffer> {
    // Only the validated local API stream receives cookies. No API headers are copied.
    try {
      const response = await fetch(url.href, {
        credentials, redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', signal,
      });
      if (!response.ok || response.redirected || response.type === 'opaqueredirect') {
        throw new ProtectedMediaError(response.status);
      }
      const data = await response.arrayBuffer();
      signal.throwIfAborted();
      return data;
    } catch (error) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      throw error instanceof ProtectedMediaError ? error : new ProtectedMediaError();
    }
  }

  private apiUrl(value: string): URL {
    const base = new URL(this.config.apiBaseUrl.replace(/\/$/, '') + '/', this.document.baseURI);
    let url: URL;
    // Root-relative API descriptors belong to the API host, not the CRM host.
    try { url = new URL(value, base.origin); } catch { throw new ProtectedMediaError(); }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== base.origin
      || !url.pathname.startsWith(base.pathname) || url.username || url.password || url.search || url.hash) {
      throw new ProtectedMediaError();
    }
    return url;
  }

  private response<T>(source: Observable<T>, signal: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      const subscription = new Subscription();
      const abort = () => { subscription.unsubscribe(); reject(new DOMException('Aborted', 'AbortError')); };
      if (signal.aborted) { abort(); return; }
      signal.addEventListener('abort', abort, { once: true });
      subscription.add(() => signal.removeEventListener('abort', abort));
      subscription.add(source.subscribe({
        next: value => { resolve(value); subscription.unsubscribe(); },
        error: error => { reject(new ProtectedMediaError(Number.isInteger(error?.status) ? error.status : 0)); subscription.unsubscribe(); },
      }));
    });
  }
}
