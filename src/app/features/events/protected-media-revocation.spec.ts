import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { NEVER, Observable, of } from 'rxjs';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { EventMedia } from '../../core/events/events.types';
import { EventsService } from '../../core/events/events.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventDetailPageComponent } from './event-detail-page.component';
import { EventSeriesDetailPageComponent } from './event-series-detail-page.component';
import { API_CONFIG } from '../../core/http/api-config';

const media = {
  id: 8,
  purpose: 'RESOURCE',
  source_type: 'UPLOAD',
  media_kind: 'DOCUMENT',
} as EventMedia;

function createAccessHarness() {
  const status = signal<'idle' | 'ready'>('idle');
  const capabilities = signal<string[]>([]);
  const access = {
    status,
    hasCapability: (code: string) => status() === 'ready' && capabilities().includes(code),
  };
  return { status, capabilities, access };
}

function createMediaServiceHarness() {
  let retrievalSignal: AbortSignal | undefined;
  const retrieval = (signal: AbortSignal) => {
    retrievalSignal = signal;
    return new Observable<ArrayBuffer>(subscriber => {
      const abort = () => subscriber.error(new DOMException('Request cancelled', 'AbortError'));
      signal.addEventListener('abort', abort, { once: true });
      return () => signal.removeEventListener('abort', abort);
    });
  };
  return {
    retrievalSignal: () => retrievalSignal,
    service: {
      get: () => of({ id: 5 } as never),
      list: () => of([]),
      listSeries: () => of({ count: 0, next: null, previous: null, results: [] }),
      recurrencePreview: () => of([]),
      listMedia: () => of([]),
      listSchedules: () => of([]),
      listSeriesMedia: () => of([]),
      locationNavigation: () => of({ available: false, url: null, source: 'none' }),
      locationFreshness: () => of({} as never),
      mediaPreviewData: (_id: number, _mediaId: number, signal: AbortSignal) => retrieval(signal),
      seriesMediaPreviewData: (_id: number, _mediaId: number, signal: AbortSignal) => retrieval(signal),
        listCategories: () => of([]),
        listTags: () => of([]),
    },
  };
}

describe('protected PDF access revocation', () => {
  it('clears Event media and aborts an in-flight preview when read capability is removed', async () => {
    const auth = createAccessHarness();
    const mediaApi = createMediaServiceHarness();
    await TestBed.configureTestingModule({
      imports: [EventDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: StaffAccessService, useValue: auth.access },
        { provide: EventsService, useValue: mediaApi.service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }), queryParamMap: convertToParamMap({}) }, queryParamMap: NEVER } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(EventDetailPageComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    auth.capabilities.set(['EVENTS_READ']); auth.status.set('ready');
    fixture.detectChanges();
    page.event.set({ id: 5 } as never); page.media.set([media]); page.previewMedia.set(media);
    const loader = page.pdfPreviewLoader(media)!;
    const pending = loader(new AbortController().signal);
    expect(mediaApi.retrievalSignal()).toBeTruthy();

    auth.capabilities.set([]);
    fixture.detectChanges();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(mediaApi.retrievalSignal()!.aborted).toBe(true);
    expect(page.event()).toBeNull();
    expect(page.media()).toEqual([]);
    expect(page.previewMedia()).toBeNull();
    fixture.destroy();
  });

  it('clears Event Series media and aborts an in-flight preview when read capability is removed', async () => {
    const auth = createAccessHarness();
    const mediaApi = createMediaServiceHarness();
    await TestBed.configureTestingModule({
      imports: [EventSeriesDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: StaffAccessService, useValue: auth.access },
        { provide: EventsService, useValue: mediaApi.service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }), queryParamMap: convertToParamMap({}) }, queryParamMap: NEVER } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(EventSeriesDetailPageComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    auth.capabilities.set(['EVENTS_READ']); auth.status.set('ready');
    fixture.detectChanges();
    page.series.set({ id: 3 } as never); page.media.set([media]); page.previewMedia.set(media);
    const loader = page.pdfPreviewLoader(media)!;
    const pending = loader(new AbortController().signal);
    expect(mediaApi.retrievalSignal()).toBeTruthy();

    auth.capabilities.set([]);
    fixture.detectChanges();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(mediaApi.retrievalSignal()!.aborted).toBe(true);
    expect(page.series()).toBeNull();
    expect(page.media()).toEqual([]);
    expect(page.previewMedia()).toBeNull();
    fixture.destroy();
  });
});
