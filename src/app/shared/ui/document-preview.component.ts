import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnChanges, OnDestroy, SimpleChanges, ViewChild, inject, input, isDevMode, output, signal } from '@angular/core';
import { type PDFDocumentLoadingTask, type PDFDocumentProxy, type PDFPageProxy, type RenderTask, type TextLayer } from 'pdfjs-dist';
import { DOCUMENT_PREVIEW_PDF_ENGINE } from './document-preview-pdf-engine';

export type DocumentPreviewLoader = (signal: AbortSignal) => Promise<ArrayBuffer>;
type PreviewPhase = 'worker-setup' | 'retrieve' | 'load-document' | 'get-page' | 'render-page';

@Component({
  selector: 'app-document-preview',
  imports: [CommonModule],
  templateUrl: './document-preview.component.html',
  styleUrl: './document-preview.component.css',
})
export class DocumentPreviewComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly pdfEngine = inject(DOCUMENT_PREVIEW_PDF_ENGINE);
  readonly url = input.required<string | null>();
  readonly loadData = input<DocumentPreviewLoader | null>(null);
  readonly failed = output<void>();
  @ViewChild('documentViewport') private readonly documentViewport?: ElementRef<HTMLElement>;
  @ViewChild('canvas') private readonly canvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('textLayer') private readonly textLayer?: ElementRef<HTMLElement>;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly totalPages = signal(0);
  readonly zoom = signal(1);
  readonly fitWidth = signal(true);
  readonly expanded = signal(false);
  private documentProxy: PDFDocumentProxy | null = null;
  private loadingTask: PDFDocumentLoadingTask | null = null;
  private renderTask: RenderTask | null = null;
  private textLayerTask: TextLayer | null = null;
  private viewReady = false;
  private loadToken = 0;
  private renderToken = 0;
  private renderedScale = 1;
  private retrieval: AbortController | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeFrame: number | null = null;
  private observedWidth = -1;
  private readonly fullscreenChanged = () => this.scheduleRender();

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (typeof ResizeObserver !== 'undefined' && this.documentViewport) {
      this.resizeObserver = new ResizeObserver(entries => {
        const width = entries[0]?.contentRect.width;
        if (width !== undefined && width !== this.observedWidth) {
          this.observedWidth = width;
          if (this.fitWidth()) this.scheduleRender();
        }
      });
      this.resizeObserver.observe(this.documentViewport.nativeElement);
    }
    document.addEventListener('fullscreenchange', this.fullscreenChanged);
    void this.loadDocument(this.url());
  }
  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['url'] || changes['loadData']) && this.viewReady) void this.loadDocument(this.url());
  }

  async loadDocument(url: string | null): Promise<void> {
    const token = ++this.loadToken;
    this.retrieval?.abort();
    const retrieval = new AbortController();
    this.retrieval = retrieval;
    await this.destroyDocument();
    if (token !== this.loadToken || !this.viewReady) return;
    this.loading.set(true); this.error.set(null); this.page.set(1); this.totalPages.set(0);
    const loader = this.loadData();
    if (!url || !loader) { this.setError('This document preview is unavailable.'); return; }
    let phase: PreviewPhase = 'worker-setup';
    try {
      // Resolve from the application base rather than the current route. A
      // relative value would become `/events/pdfjs/...` on Event detail URLs.
      this.pdfEngine.setWorkerSource(new URL('pdfjs/pdf.worker.min.mjs', document.baseURI).toString());
      phase = 'retrieve';
      const data = await loader(retrieval.signal);
      if (token !== this.loadToken) return;
      phase = 'load-document';
      this.loadingTask = this.pdfEngine.getDocument({ data, enableXfa: false, useWorkerFetch: false });
      const loaded = await this.loadingTask.promise;
      if (token !== this.loadToken) { await loaded.cleanup(); return; }
      this.documentProxy = loaded; this.totalPages.set(loaded.numPages); this.loading.set(false);
      await this.renderCurrentPage(token);
    } catch (error) { if (token === this.loadToken && !this.isCancellation(error)) this.reportError(error, phase); }
  }

  retry(): void { void this.loadDocument(this.url()); }
  previousPage(): void { if (this.page() > 1) { this.page.update(value => value - 1); void this.renderCurrentPage(this.loadToken); } }
  nextPage(): void { if (this.page() < this.totalPages()) { this.page.update(value => value + 1); void this.renderCurrentPage(this.loadToken); } }
  zoomOut(): void {
    const currentScale = this.fitWidth() ? this.renderedScale : this.zoom();
    this.fitWidth.set(false);
    this.zoom.set(Math.max(.5, Number((currentScale - .1).toFixed(2))));
    void this.renderCurrentPage(this.loadToken);
  }
  zoomIn(): void {
    const currentScale = this.fitWidth() ? this.renderedScale : this.zoom();
    if (currentScale >= 3) return;
    this.fitWidth.set(false);
    this.zoom.set(Math.min(3, Number((currentScale + .1).toFixed(2))));
    void this.renderCurrentPage(this.loadToken);
  }
  fitToWidth(): void { this.fitWidth.set(true); void this.renderCurrentPage(this.loadToken); }
  resetZoom(): void { this.fitWidth.set(false); this.zoom.set(1); void this.renderCurrentPage(this.loadToken); }
  async toggleExpanded(): Promise<void> {
    const element = this.documentViewport?.nativeElement;
    if (!element) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (element.requestFullscreen) await element.requestFullscreen();
    else this.expanded.update(value => !value);
    this.scheduleRender();
  }

  private scheduleRender(): void {
    if (!this.viewReady || this.resizeFrame !== null) return;
    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = null;
      if (this.viewReady) void this.renderCurrentPage(this.loadToken);
    });
  }

  async renderCurrentPage(token: number): Promise<void> {
    const documentProxy = this.documentProxy;
    const canvas = this.canvas?.nativeElement;
    const textLayerContainer = this.textLayer?.nativeElement;
    const viewportElement = this.documentViewport?.nativeElement;
    if (!documentProxy || !canvas || !textLayerContainer || !viewportElement || token !== this.loadToken) return;
    const previousRender = this.renderTask?.promise.catch(() => undefined);
    this.cancelRendering();
    const renderToken = this.renderToken;
    const current = () => token === this.loadToken && renderToken === this.renderToken && this.viewReady;
    textLayerContainer.replaceChildren();
    let task: RenderTask | null = null;
    let textLayer: TextLayer | null = null;
    let phase: PreviewPhase = 'get-page';
    try {
      await previousRender;
      if (!current()) return;
      const page: PDFPageProxy = await documentProxy.getPage(this.page());
      if (!current()) return;
      phase = 'render-page';
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = this.fitWidth() ? Math.max(.5, (viewportElement.clientWidth - 32) / baseViewport.width) : this.zoom();
      this.renderedScale = scale;
      const viewport = page.getViewport({ scale });
      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.ceil(viewport.width * pixelRatio); canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = viewport.width + 'px'; canvas.style.height = viewport.height + 'px';
      // PDF.js 6.5's generated spans and setLayerDimensions use these variables.
      textLayerContainer.style.setProperty('--total-scale-factor', String(viewport.scale * (viewport.userUnit ?? 1)));
      textLayerContainer.style.setProperty('--scale-round-x', '1px');
      textLayerContainer.style.setProperty('--scale-round-y', '1px');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas context unavailable');
      task = page.render({ canvas, canvasContext: context, viewport, transform: [pixelRatio, 0, 0, pixelRatio, 0, 0] });
      this.renderTask = task;
      // Observe the render promise immediately, including cancellation while text is pending.
      await Promise.all([
        task.promise,
        page.getTextContent().then(textContent => {
          if (!current()) return;
          textLayer = this.pdfEngine.createTextLayer({ textContentSource: textContent, container: textLayerContainer, viewport });
          this.textLayerTask = textLayer;
          return textLayer.render();
        }),
      ]);
    } catch (error) {
      if (current() && !this.isCancellation(error)) {
        this.cancelRendering();
        this.reportError(error, phase);
      }
    } finally {
      if (this.renderTask === task) this.renderTask = null;
      if (this.textLayerTask === textLayer) this.textLayerTask = null;
    }
  }

  private setError(message: string): void { this.loading.set(false); this.error.set(message); this.failed.emit(); }
  private isCancellation(error: unknown): boolean {
    const name = (error as { name?: string })?.name;
    return name === 'RenderingCancelledException' || name === 'AbortException' || name === 'AbortError';
  }
  private reportError(error: unknown, phase: PreviewPhase): void {
    if (isDevMode()) {
      const { name, status } = (error ?? {}) as { name?: unknown; status?: unknown };
      // Names are allowlisted: never log raw errors, messages, URLs or response bodies.
      const names = ['Error', 'TypeError', 'RangeError', 'HttpErrorResponse', 'ProtectedMediaError', 'PasswordException', 'InvalidPDFException', 'ResponseException', 'UnknownErrorException'];
      console.warn('[DocumentPreview]', {
        phase,
        name: typeof name === 'string' && names.includes(name) ? name : 'UnknownError',
        status: typeof status === 'number' && Number.isInteger(status) && status >= 0 && status <= 599 ? status : null,
      });
    }
    this.setError(this.errorMessage(error, phase));
  }
  private errorMessage(error: unknown, phase: PreviewPhase): string {
    const name = (error as { name?: string })?.name;
    const status = (error as { status?: number })?.status;
    if (status === 401 || status === 403) return 'You do not have permission to preview this document, or your session has expired.';
    if (status === 404) return 'This document is no longer available.';
    if (status === 0) return 'The document could not be retrieved. Check your connection and try again.';
    if (name === 'PasswordException') return 'This PDF is password-protected and cannot be previewed here.';
    if (name === 'InvalidPDFException') return 'This PDF appears to be invalid or corrupted.';
    if (name === 'ResponseException' || name === 'MissingPDFException' || name === 'UnexpectedResponseException') return 'This document is unavailable or could not be read.';
    if (phase === 'worker-setup' || (phase === 'load-document' && (name === 'Error' || name === 'UnknownErrorException'))) return 'The PDF viewer could not start. Please try again.';
    return 'The PDF could not be loaded. Check your access and try again.';
  }
  private cancelRendering(): void {
    this.renderToken++;
    this.renderTask?.cancel(); this.renderTask = null;
    this.textLayerTask?.cancel(); this.textLayerTask = null;
  }
  private async destroyDocument(): Promise<void> {
    this.cancelRendering();
    const loadingTask = this.loadingTask;
    const documentProxy = this.documentProxy;
    this.loadingTask = null; this.documentProxy = null;
    if (loadingTask) { try { await loadingTask.destroy(); } catch { /* best effort */ } }
    if (documentProxy) { try { await documentProxy.cleanup(); } catch { /* best effort */ } }
  }
  ngOnDestroy(): void {
    this.viewReady = false; this.loadToken++;
    this.retrieval?.abort(); this.retrieval = null;
    this.resizeObserver?.disconnect();
    document.removeEventListener('fullscreenchange', this.fullscreenChanged);
    if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
    void this.destroyDocument();
  }
}
