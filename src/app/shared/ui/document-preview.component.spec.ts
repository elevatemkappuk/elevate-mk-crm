import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist';
import { vi } from 'vitest';
import { DocumentPreviewComponent } from './document-preview.component';

const pdf = vi.hoisted(() => ({
  getDocument: vi.fn(), renderText: vi.fn(), cancelText: vi.fn(),
}));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: pdf.getDocument,
  TextLayer: class {
    render() { return pdf.renderText(); }
    cancel() { pdf.cancelText(); }
  },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function settle() {
  // Drain the bounded page/text/render promise chain without timers.
  for (let index = 0; index < 10; index++) await Promise.resolve();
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
    pdf.renderText.mockReset();
    pdf.cancelText.mockReset();
    pdf.renderText.mockResolvedValue(undefined);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
    render = vi.fn().mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
    getTextContent = vi.fn().mockResolvedValue({ items: [], styles: {} });
    page = {
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale, scale, userUnit: 1 }),
      render, getTextContent,
    } as unknown as PDFPageProxy;
    getPage = vi.fn().mockResolvedValue(page);
    const documentProxy = { numPages: 2, getPage, cleanup: vi.fn().mockResolvedValue(undefined) } as unknown as PDFDocumentProxy;
    pdf.getDocument.mockReturnValue({ promise: Promise.resolve(documentProxy), destroy: vi.fn().mockResolvedValue(undefined) });
    await TestBed.configureTestingModule({ imports: [DocumentPreviewComponent] }).compileComponents();
    fixture = TestBed.createComponent(DocumentPreviewComponent);
    fixture.componentRef.setInput('url', null);
    fixture.componentRef.setInput('loadData', async () => new ArrayBuffer(4));
    fixture.detectChanges();
    await fixture.whenStable();
    // Settle the initial unavailable-URL state deterministically before each
    // test starts an explicit synthetic-document load.
    await fixture.componentInstance.loadDocument(null);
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
    expect(GlobalWorkerOptions.workerSrc).toBe(new URL('pdfjs/pdf.worker.min.mjs', document.baseURI).toString());
  });

  it('discards an older page lookup after newer navigation renders', async () => {
    const firstPage = deferred<PDFPageProxy>();
    getPage.mockReturnValueOnce(firstPage.promise);
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await settle();
    fixture.componentInstance.nextPage();
    await settle();
    firstPage.resolve(page);
    await initialLoad;
    expect(getPage.mock.calls.map(call => call[0])).toEqual([1, 2]);
    expect(render).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('observes canvas cancellation immediately and discards stale text', async () => {
    const firstText = deferred<Awaited<ReturnType<PDFPageProxy['getTextContent']>>>();
    const canvasWork = deferred<void>();
    const cancel = vi.fn(() => canvasWork.reject(Object.assign(new Error('cancelled'), { name: 'RenderingCancelledException' })));
    getTextContent.mockReturnValueOnce(firstText.promise);
    render.mockReturnValueOnce({ promise: canvasWork.promise, cancel });
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await settle();
    fixture.componentInstance.nextPage();
    await settle();
    firstText.resolve({ items: [], styles: {}, lang: null });
    await initialLoad;
    await settle();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(pdf.renderText).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.error()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('cancels active text work when destroyed without reporting cancellation as failure', async () => {
    const textWork = deferred<void>();
    pdf.renderText.mockReturnValueOnce(textWork.promise);
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await settle();
    fixture.componentInstance.ngOnDestroy();
    expect(pdf.cancelText).toHaveBeenCalledTimes(1);
    textWork.reject(Object.assign(new Error('cancelled'), { name: 'AbortException' }));
    await initialLoad;
    expect(fixture.componentInstance.error()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not start rendering when a pending page arrives after destruction', async () => {
    const firstPage = deferred<PDFPageProxy>();
    getPage.mockReturnValueOnce(firstPage.promise);
    const initialLoad = fixture.componentInstance.loadDocument('/synthetic-preview');
    await settle();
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
    fixture.componentRef.setInput('url', '/synthetic-preview');
    fixture.detectChanges();
    await settle();
    expect(fixture.componentInstance.error()).toBeTruthy();
    expect(render).not.toHaveBeenCalled();
    fixture.componentInstance.retry();
    await settle();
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
    const loader = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    fixture.componentRef.setInput('loadData', loader);
    const oldLoad = fixture.componentInstance.loadDocument('/first');
    await settle();
    const currentLoad = fixture.componentInstance.loadDocument('/second');
    await settle();
    expect((loader.mock.calls[0][0] as AbortSignal).aborted).toBe(true);
    const currentBytes = new ArrayBuffer(8);
    second.resolve(currentBytes); await currentLoad;
    first.resolve(new ArrayBuffer(4)); await oldLoad;
    expect(pdf.getDocument).toHaveBeenCalledTimes(1);
    expect(pdf.getDocument).toHaveBeenCalledWith({ data: currentBytes, enableXfa: false, useWorkerFetch: false });
    expect(getPage).toHaveBeenCalledTimes(1);
  });

  it('aborts pending retrieval on destroy and ignores a loader that resolves after cancellation', async () => {
    const retrieval = deferred<ArrayBuffer>();
    const loader = vi.fn().mockReturnValue(retrieval.promise);
    fixture.componentRef.setInput('loadData', loader);
    const pending = fixture.componentInstance.loadDocument('/first');
    await settle();
    fixture.componentInstance.ngOnDestroy();
    expect((loader.mock.calls[0][0] as AbortSignal).aborted).toBe(true);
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
    fixture.componentInstance.resetZoom(); await settle();
    const textLayer = fixture.nativeElement.querySelector('.text-layer') as HTMLElement;
    expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('1');
    fixture.componentInstance.zoomIn(); await settle();
    expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('1.1');
    expect(render.mock.calls.at(-1)![0].viewport.scale).toBe(1.1);
    fixture.componentInstance.fitToWidth(); await settle();
    expect(textLayer.style.getPropertyValue('--total-scale-factor')).toBe('.5'.replace(/^\./, '0.'));
    expect(textLayer.style.getPropertyValue('--scale-round-x')).toBe('1px');
    expect(textLayer.style.getPropertyValue('--scale-round-y')).toBe('1px');
  });

  it('increments from the rendered fit-width scale instead of shrinking to the stored zoom', async () => {
    const viewport = fixture.nativeElement.querySelector('.document-preview') as HTMLElement;
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 1200 });
    await fixture.componentInstance.loadDocument('/synthetic-preview');
    const fittedScale = render.mock.calls.at(-1)![0].viewport.scale as number;
    expect(fittedScale).toBeGreaterThan(1);
    fixture.componentInstance.zoomIn(); await settle();
    const zoomedScale = render.mock.calls.at(-1)![0].viewport.scale as number;
    expect(zoomedScale).toBeGreaterThan(fittedScale);
    expect(fixture.componentInstance.fitWidth()).toBe(false);
  });
});
