import { ComponentFixture, TestBed } from '@angular/core/testing';
import { type PDFDocumentProxy, type PDFPageProxy, type TextLayer } from 'pdfjs-dist';
import { vi } from 'vitest';
import { DocumentPreviewComponent } from './document-preview.component';
import { DOCUMENT_PREVIEW_PDF_ENGINE, type DocumentPreviewPdfEngine } from './document-preview-pdf-engine';

const pdf = {
  setWorkerSource: vi.fn(),
  getDocument: vi.fn(),
  createTextLayer: vi.fn(),
  renderText: vi.fn(),
  cancelText: vi.fn(),
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe('DocumentPreviewComponent', () => {
  let fixture: ComponentFixture<DocumentPreviewComponent>;
  let getPage: ReturnType<typeof vi.fn>;
  let render: ReturnType<typeof vi.fn>;
  let getTextContent: ReturnType<typeof vi.fn>;
  let page: PDFPageProxy;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    // A canceled load can leave a one-shot mock response queued. Reset both
    // calls and implementations so suite ordering cannot leak PDF outcomes.
    pdf.getDocument.mockReset();
    pdf.setWorkerSource.mockReset();
    pdf.createTextLayer.mockReset();
    pdf.renderText.mockReset();
    pdf.cancelText.mockReset();
    pdf.renderText.mockResolvedValue(undefined);
    pdf.createTextLayer.mockImplementation(() => ({
      render: () => pdf.renderText(),
      cancel: () => pdf.cancelText(),
    }) as unknown as TextLayer);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
    render = vi.fn().mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
    getTextContent = vi.fn().mockResolvedValue({ items: [], styles: {} });
    page = {
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale, scale, userUnit: 1 }),
      render, getTextContent,
    } as unknown as PDFPageProxy;
    getPage = vi.fn().mockResolvedValue(page);
    pdf.getDocument.mockImplementation(() => {
      const documentProxy = {
        numPages: 2,
        getPage,
        cleanup: vi.fn().mockResolvedValue(undefined),
      } as unknown as PDFDocumentProxy;
      return {
        promise: Promise.resolve(documentProxy),
        destroy: vi.fn().mockResolvedValue(undefined),
      };
    });
    await TestBed.configureTestingModule({
      imports: [DocumentPreviewComponent],
      providers: [{ provide: DOCUMENT_PREVIEW_PDF_ENGINE, useValue: pdf as unknown as DocumentPreviewPdfEngine }],
    }).compileComponents();
    fixture = TestBed.createComponent(DocumentPreviewComponent);
    fixture.componentRef.setInput('url', null);
    fixture.componentRef.setInput('loadData', async () => new ArrayBuffer(4));
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.waitFor(() => {
      expect(fixture.componentInstance.error()).toBe('This document preview is unavailable.');
    });
    fixture.detectChanges();
  });

  afterEach(() => { fixture.destroy(); vi.restoreAllMocks(); });

  it('keeps the same canvas mounted while loading and starts page one without a second action', async () => {
    expect(fixture.nativeElement.textContent).toContain('This document preview is unavailable.');
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('canvas')).toBe(canvas);
    expect(fixture.nativeElement.querySelector('.document-scroll').hidden).toBe(true);
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    fixture.detectChanges();
    expect(getPage).toHaveBeenCalledWith(1);
    expect(render).toHaveBeenCalledTimes(1);
    expect(render.mock.calls[0][0].canvas).toBe(canvas);
    expect(canvas.height).toBe(400);
    expect(fixture.nativeElement.querySelector('.document-scroll').hidden).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 2');
    expect(pdf.setWorkerSource).toHaveBeenCalledWith(new URL('pdfjs/pdf.worker.min.mjs', document.baseURI).toString());
  });

  it('discards an older page lookup after newer navigation renders', async () => {
    const firstPage = deferred<PDFPageProxy>();
    const firstPageRequested = deferred<void>();
    const secondPageRequested = deferred<void>();
    getPage.mockImplementation((pageNumber: number) => {
      if (pageNumber === 1) {
        firstPageRequested.resolve();
        return firstPage.promise;
      }
      secondPageRequested.resolve();
      return Promise.resolve(page);
    });
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await firstPageRequested.promise;
    fixture.componentInstance.nextPage();
    await secondPageRequested.promise;
    firstPage.resolve(page);
    await initialLoad;
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1));
    expect(getPage.mock.calls.map(call => call[0])).toEqual([1, 2]);
    expect(render).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('observes canvas cancellation immediately and discards stale text', async () => {
    const firstText = deferred<Awaited<ReturnType<PDFPageProxy['getTextContent']>>>();
    const canvasWork = deferred<void>();
    const firstTextRequested = deferred<void>();
    const firstCanvasStarted = deferred<void>();
    const secondPageRequested = deferred<void>();
    const secondCanvasFinished = deferred<void>();
    const cancel = vi.fn(() => canvasWork.reject(Object.assign(new Error('cancelled'), { name: 'RenderingCancelledException' })));
    getTextContent.mockImplementationOnce(() => {
      firstTextRequested.resolve();
      return firstText.promise;
    });
    getPage.mockImplementation((pageNumber: number) => {
      if (pageNumber === 2) secondPageRequested.resolve();
      return Promise.resolve(page);
    });
    render.mockImplementationOnce(() => {
      firstCanvasStarted.resolve();
      return { promise: canvasWork.promise, cancel };
    }).mockImplementation(() => {
      secondCanvasFinished.resolve();
      return { promise: Promise.resolve(), cancel: vi.fn() };
    });
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await Promise.all([firstTextRequested.promise, firstCanvasStarted.promise]);
    fixture.componentInstance.nextPage();
    await secondPageRequested.promise;
    firstText.resolve({ items: [], styles: {}, lang: null });
    await secondCanvasFinished.promise;
    await initialLoad;
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(pdf.renderText).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.error()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('cancels active text work when destroyed without reporting cancellation as failure', async () => {
    const textWork = deferred<void>();
    const textRenderStarted = deferred<void>();
    pdf.renderText.mockImplementationOnce(() => {
      textRenderStarted.resolve();
      return textWork.promise;
    });
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await textRenderStarted.promise;
    fixture.componentInstance.ngOnDestroy();
    expect(pdf.cancelText).toHaveBeenCalledTimes(1);
    textWork.reject(Object.assign(new Error('cancelled'), { name: 'AbortException' }));
    await initialLoad;
    expect(fixture.componentInstance.error()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not start rendering when a pending page arrives after destruction', async () => {
    const firstPage = deferred<PDFPageProxy>();
    const firstPageRequested = deferred<void>();
    getPage.mockImplementationOnce(() => {
      firstPageRequested.resolve();
      return firstPage.promise;
    });
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await firstPageRequested.promise;
    fixture.componentInstance.ngOnDestroy();
    firstPage.resolve(page);
    await initialLoad;
    expect(render).not.toHaveBeenCalled();
    expect(pdf.renderText).not.toHaveBeenCalled();
  });

  it('starts a fresh first-page render on retry after a failed load', async () => {
    pdf.getDocument.mockReturnValueOnce({
      promise: Promise.reject({ name: 'ResponseException', status: 503 }),
      destroy: vi.fn().mockResolvedValue(undefined),
    });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    expect(fixture.componentInstance.error()).toBe('This document is unavailable or could not be read.');
    expect(pdf.getDocument).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();

    fixture.componentRef.setInput('url', '/synthetic-preview');
    const originalLoad = fixture.componentInstance.loadDocument.bind(fixture.componentInstance);
    const retryCompleted = deferred<void>();
    vi.spyOn(fixture.componentInstance, 'loadDocument').mockImplementation(async url => {
      await originalLoad(url);
      retryCompleted.resolve();
    });
    fixture.componentInstance.retry();
    await retryCompleted.promise;
    expect(pdf.getDocument).toHaveBeenCalledTimes(2);
    expect(getPage).toHaveBeenCalledWith(1);
    expect(render).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('maps a load-stage worker Error and logs no raw message or signed URL', async () => {
    pdf.getDocument.mockReturnValue({
      promise: Promise.reject(new Error('Setting up fake worker failed: https://private.invalid/?signature=secret')),
      destroy: vi.fn().mockResolvedValue(undefined),
    });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    expect(fixture.componentInstance.error()).toBe('The PDF viewer could not start. Please try again.');
    expect(warn).toHaveBeenCalledWith('[DocumentPreview]', { phase: 'load-document', name: 'Error', status: null });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('signature');
  });

  it('preserves protected-retrieval permission failures without logging response data', async () => {
    fixture.componentRef.setInput('loadData', async () => { throw { name: 'HttpErrorResponse', status: 403, message: 'private URL', error: 'private body' }; });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    expect(fixture.componentInstance.error()).toContain('permission');
    expect(warn).toHaveBeenCalledWith('[DocumentPreview]', { phase: 'retrieve', name: 'HttpErrorResponse', status: 403 });
    expect(pdf.getDocument).not.toHaveBeenCalled();
  });

  it('maps retrieval status zero to connection feedback rather than worker-start feedback', async () => {
    fixture.componentRef.setInput('loadData', async () => { throw { name: 'HttpErrorResponse', status: 0, message: 'private URL' }; });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    expect(fixture.componentInstance.error()).toBe('The document could not be retrieved. Check your connection and try again.');
    expect(warn).toHaveBeenCalledWith('[DocumentPreview]', { phase: 'retrieve', name: 'HttpErrorResponse', status: 0 });
    expect(pdf.getDocument).not.toHaveBeenCalled();
  });

  it('aborts replaced retrieval and prevents late bytes from replacing the current document', async () => {
    const first = deferred<ArrayBuffer>();
    const second = deferred<ArrayBuffer>();
    const firstRetrievalStarted = deferred<AbortSignal>();
    const secondRetrievalStarted = deferred<void>();
    const loader = vi.fn()
      .mockImplementationOnce((signal: AbortSignal) => {
        firstRetrievalStarted.resolve(signal);
        return first.promise;
      })
      .mockImplementationOnce(() => {
        secondRetrievalStarted.resolve();
        return second.promise;
      });
    fixture.componentRef.setInput('loadData', loader);
    const oldLoad = fixture.componentInstance.loadDocument('/first');
    const firstSignal = await firstRetrievalStarted.promise;
    const currentLoad = fixture.componentInstance.loadDocument('/second');
    await secondRetrievalStarted.promise;
    expect(firstSignal.aborted).toBe(true);
    const currentBytes = new ArrayBuffer(8);
    second.resolve(currentBytes); await currentLoad;
    first.resolve(new ArrayBuffer(4)); await oldLoad;
    expect(pdf.getDocument).toHaveBeenCalledTimes(1);
    expect(pdf.getDocument).toHaveBeenCalledWith({ data: currentBytes, enableXfa: false, useWorkerFetch: false });
    expect(getPage).toHaveBeenCalledTimes(1);
  });

  it('aborts pending retrieval on destroy and ignores a loader that resolves after cancellation', async () => {
    const retrieval = deferred<ArrayBuffer>();
    const retrievalStarted = deferred<AbortSignal>();
    const loader = vi.fn((signal: AbortSignal) => {
      retrievalStarted.resolve(signal);
      return retrieval.promise;
    });
    fixture.componentRef.setInput('loadData', loader);
    const pending = fixture.componentInstance.loadDocument('/first');
    const retrievalSignal = await retrievalStarted.promise;
    fixture.componentInstance.ngOnDestroy();
    expect(retrievalSignal.aborted).toBe(true);
    retrieval.resolve(new ArrayBuffer(4)); await pending;
    expect(pdf.getDocument).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('requires the byte loader and never gives a protected network URL to PDF.js', async () => {
    fixture.componentRef.setInput('loadData', null);
    await fixture.componentInstance.loadDocument('https://private.invalid/document.pdf');
    expect(pdf.getDocument).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('unavailable');
  });

  it('updates PDF.js text scale with the same viewport used by the canvas after zoom and fit', async () => {
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    fixture.componentInstance.resetZoom();
    const textLayer = fixture.nativeElement.querySelector('.text-layer') as HTMLElement;
    await vi.waitFor(() => expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('1'));
    fixture.componentInstance.zoomIn();
    await vi.waitFor(() => expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('1.1'));
    expect(render.mock.calls.at(-1)![0].viewport.scale).toBe(1.1);
    fixture.componentInstance.fitToWidth();
    await vi.waitFor(() => expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('0.5'));
    expect(textLayer.style.getPropertyValue('--scale-round-x')).toBe('1px');
    expect(textLayer.style.getPropertyValue('--scale-round-y')).toBe('1px');
  });

  it('increments from the rendered fit-width scale instead of shrinking to the stored zoom', async () => {
    const viewport = fixture.nativeElement.querySelector('.document-preview') as HTMLElement;
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 1200 });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    const fittedScale = render.mock.calls.at(-1)![0].viewport.scale as number;
    expect(fittedScale).toBeGreaterThan(1);
    fixture.componentInstance.zoomIn();
    await vi.waitFor(() => {
      expect(render.mock.calls.at(-1)![0].viewport.scale).toBeGreaterThan(fittedScale);
    });
    const zoomedScale = render.mock.calls.at(-1)![0].viewport.scale as number;
    expect(zoomedScale).toBeGreaterThan(fittedScale);
    expect(fixture.componentInstance.fitWidth()).toBe(false);
  });
});
