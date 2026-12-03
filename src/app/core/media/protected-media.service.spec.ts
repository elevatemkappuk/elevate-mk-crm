import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { API_CONFIG } from '../http/api-config';
import { apiCredentialsInterceptor } from '../http/auth-http.interceptors';
import { ProtectedMediaService } from './protected-media.service';

describe('ProtectedMediaService', () => {
  const api = 'http://localhost:8000/api/v1';
  const origin = 'https://bucket.s3.eu-west-2.amazonaws.com';
  const accessUrl = `${api}/events/5/media/8/access/`;
  const streamUrl = `${api}/events/5/media/8/preview/`;
  let service: ProtectedMediaService;
  let http: HttpTestingController;
  let binaryFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([apiCredentialsInterceptor])), provideHttpClientTesting(),
      { provide: API_CONFIG, useValue: { apiBaseUrl: api, mediaStorageOrigins: [origin] } },
    ] });
    service = TestBed.inject(ProtectedMediaService);
    http = TestBed.inject(HttpTestingController);
    binaryFetch = vi.fn().mockImplementation(() => Promise.resolve(new Response(new Uint8Array([37, 80, 68, 70]))));
    vi.stubGlobal('fetch', binaryFetch);
  });
  afterEach(() => { http.verify(); vi.unstubAllGlobals(); });

  function grant(value: object): void {
    const request = http.expectOne(accessUrl);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.transferCache).toBe(false);
    request.flush(value);
  }

  it('keeps API authorization intercepted and signed storage entirely credential free', async () => {
    const controller = new AbortController();
    const pending = service.load(accessUrl, streamUrl, controller.signal);
    grant({ delivery: 'signed-url', url: `${origin}/private.pdf?signature=opaque`, expires_in: 300 });
    expect((await pending).byteLength).toBe(4);
    const [url, options] = binaryFetch.mock.calls[0];
    expect(url).toBe(`${origin}/private.pdf?signature=opaque`);
    expect(options).toEqual({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal });
    expect(options.headers).toBeUndefined();
    http.expectNone(`${origin}/private.pdf?signature=opaque`);
  });

  it('resolves relative streams against the configured API and includes credentials only there', async () => {
    const pending = service.load(accessUrl, streamUrl, new AbortController().signal);
    grant({ delivery: 'api-stream', url: '/api/v1/events/5/media/8/preview/', expires_in: null });
    await pending;
    expect(binaryFetch).toHaveBeenCalledWith(streamUrl, expect.objectContaining({ credentials: 'include', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' }));
  });

  it.each([
    { delivery: 'signed-url', url: 'http://bucket.s3.eu-west-2.amazonaws.com/a', expires_in: 300 },
    { delivery: 'signed-url', url: 'https://bucket.s3.eu-west-2.amazonaws.com.evil.example/a', expires_in: 300 },
    { delivery: 'signed-url', url: `${origin.replace('https://', 'https://user:secret@')}/a`, expires_in: 300 },
    { delivery: 'signed-url', url: `${origin}/a`, expires_in: 1.5 },
    { delivery: 'signed-url', url: `${origin}/a`, expires_in: 301 },
    { delivery: 'signed-url', url: `${origin}/a`, expires_in: 0 },
    { delivery: 'api-stream', url: 'http://localhost:4200/api/v1/events/5/media/8/preview/', expires_in: null },
    { delivery: 'api-stream', url: `${api}/events/5/media/9/preview/`, expires_in: null },
    { delivery: 'api-stream', url: `${streamUrl}?redirect=other`, expires_in: null },
    { delivery: 'unknown', url: streamUrl, expires_in: null },
  ])('rejects an untrusted destination or malformed access grant (%#)', async value => {
    const pending = expect(service.load(accessUrl, streamUrl, new AbortController().signal)).rejects.toMatchObject({ name: 'ProtectedMediaError' });
    grant(value);
    await pending;
    expect(binaryFetch).not.toHaveBeenCalled();
  });

  it('fails closed without an environment storage allowlist', async () => {
    TestBed.inject(API_CONFIG).mediaStorageOrigins = undefined;
    const pending = expect(service.load(accessUrl, streamUrl, new AbortController().signal)).rejects.toMatchObject({ name: 'ProtectedMediaError' });
    grant({ delivery: 'signed-url', url: `${origin}/a`, expires_in: 300 });
    await pending;
    expect(binaryFetch).not.toHaveBeenCalled();
  });

  it('does not retry a storage 403, and obtains fresh access for an explicit retry', async () => {
    binaryFetch.mockResolvedValueOnce(new Response('private body', { status: 403 }));
    const denied = expect(service.load(accessUrl, streamUrl, new AbortController().signal)).rejects.toMatchObject({ status: 403, message: 'Protected media could not be retrieved.' });
    grant({ delivery: 'signed-url', url: `${origin}/a?signature=first`, expires_in: 300 });
    await denied;
    expect(binaryFetch).toHaveBeenCalledTimes(1);
    const retry = service.load(accessUrl, streamUrl, new AbortController().signal);
    grant({ delivery: 'signed-url', url: `${origin}/a?signature=second`, expires_in: 300 });
    await retry;
    expect(binaryFetch.mock.calls[1][0]).toContain('signature=second');
  });

  it('cancels a pending authorization request before any binary retrieval', async () => {
    const controller = new AbortController();
    const pending = expect(service.load(accessUrl, streamUrl, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    const request = http.expectOne(accessUrl);
    controller.abort();
    await pending;
    expect(request.cancelled).toBe(true);
    expect(binaryFetch).not.toHaveBeenCalled();
  });

  it('cancels binary retrieval with the same signal and suppresses sensitive error details', async () => {
    binaryFetch.mockImplementation((_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
      options.signal!.addEventListener('abort', () => reject(new Error('private signed URL and body')));
    }));
    const controller = new AbortController();
    const pending = expect(service.load(accessUrl, streamUrl, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    grant({ delivery: 'signed-url', url: `${origin}/a`, expires_in: 300 });
    await Promise.resolve(); await Promise.resolve();
    controller.abort();
    await pending;
    expect(binaryFetch.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('does not consume a redirected response body', async () => {
    const arrayBuffer = vi.fn();
    binaryFetch.mockResolvedValue({ ok: true, status: 200, redirected: true, arrayBuffer });
    const pending = expect(service.load(accessUrl, streamUrl, new AbortController().signal)).rejects.toMatchObject({ name: 'ProtectedMediaError' });
    grant({ delivery: 'api-stream', url: streamUrl, expires_in: null });
    await pending;
    expect(arrayBuffer).not.toHaveBeenCalled();
  });
});
