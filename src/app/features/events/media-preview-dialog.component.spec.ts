import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { EventMedia } from '../../core/events/events.types';
import { DocumentPreviewComponent } from '../../shared/ui/document-preview.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';

describe('MediaPreviewDialogComponent', () => {
  let fixture: ComponentFixture<MediaPreviewDialogComponent>;
  const documentMedia: EventMedia = {
    id: 8, public_id: 'resource-8', event: 5, series: null, purpose: 'RESOURCE', media_kind: 'DOCUMENT',
    source_type: 'UPLOAD', external_provider: '', external_video_id: '', original_filename: 'agenda.pdf',
    mime_type: 'application/pdf', file_size: 2048, title: 'Event agenda', caption: '', alt_text: '',
    display_order: 0, access_mode: 'STAFF_ONLY', is_active: true, created_at: '', updated_at: '',
  };

  beforeEach(async () => {
    vi.spyOn(DocumentPreviewComponent.prototype, 'loadDocument').mockResolvedValue(undefined);
    await TestBed.configureTestingModule({ imports: [MediaPreviewDialogComponent] }).compileComponents();
    fixture = TestBed.createComponent(MediaPreviewDialogComponent);
    fixture.componentRef.setInput('media', documentMedia);
    fixture.componentRef.setInput('url', '/api/v1/events/5/media/8/preview/');
    fixture.detectChanges();
  });

  afterEach(() => { fixture.destroy(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('selects the reusable document viewer for PDF resources', () => {
    expect(fixture.nativeElement.querySelector('app-document-preview')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Open in new tab');
    expect(fixture.nativeElement.textContent).toContain('Download');
  });

  it('keeps the authorized access metadata visible in the shared dialog', () => {
    expect(fixture.nativeElement.textContent).toContain('Staff only');
    expect(fixture.nativeElement.textContent).toContain('2.0 KB');
  });

  it('selects PDF.js when the MIME contract identifies a PDF', () => {
    fixture.componentRef.setInput('media', { ...documentMedia, media_kind: 'IMAGE', mime_type: 'application/pdf' } as EventMedia);
    fixture.detectChanges();
    expect(fixture.componentInstance.isPdfDocument()).toBe(true);
    expect(fixture.nativeElement.querySelector('app-document-preview')).toBeTruthy();
  });

  it('uses PDF.js for uploaded Event Resources even when legacy classification is incomplete', () => {
    fixture.componentRef.setInput('media', { ...documentMedia, media_kind: 'IMAGE', mime_type: '', original_filename: '' } as EventMedia);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-renderer="pdfjs"]')).toBeTruthy();
  });

  it('exposes the binary loader contract for legacy-classified PDF resources', () => {
    const loader = async () => new ArrayBuffer(4);
    fixture.componentRef.setInput('documentLoader', loader);
    fixture.detectChanges();
    expect(fixture.componentInstance.documentLoader()).toBe(loader);
  });

  function mockBlobUrls() {
    const createObjectURL = vi.fn().mockReturnValue('blob:temporary-document');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = createObjectURL;
      static override revokeObjectURL = revokeObjectURL;
    });
    return { createObjectURL, revokeObjectURL };
  }

  it('downloads only newly retrieved bytes and revokes the temporary URL after the browser can consume it', async () => {
    vi.useFakeTimers();
    const urls = mockBlobUrls();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const loader = vi.fn().mockResolvedValue(new ArrayBuffer(4));
    fixture.componentRef.setInput('documentLoader', loader);
    fixture.componentInstance.download();
    await Promise.resolve();
    expect(loader).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(urls.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    const link = click.mock.instances[0] as HTMLAnchorElement;
    expect(link.href).toBe('blob:temporary-document');
    expect(link.download).toBe('agenda.pdf');
    expect(urls.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:temporary-document');
  });

  it('opens a reserved tab with a Blob URL and never navigates directly to the API or storage URL', async () => {
    vi.useFakeTimers(); mockBlobUrls();
    const tab = { opener: {}, closed: false, location: { replace: vi.fn() }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    fixture.componentRef.setInput('documentLoader', vi.fn().mockResolvedValue(new ArrayBuffer(4)));
    fixture.componentInstance.openInNewTab(); await Promise.resolve();
    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(tab.opener).toBeNull();
    expect(tab.location.replace).toHaveBeenCalledWith('blob:temporary-document');
  });

  it('aborts pending exports on close and never exposes bytes arriving afterwards', async () => {
    const urls = mockBlobUrls();
    let resolve!: (bytes: ArrayBuffer) => void;
    const loader = vi.fn().mockReturnValue(new Promise<ArrayBuffer>(yes => resolve = yes));
    fixture.componentRef.setInput('documentLoader', loader);
    fixture.componentInstance.download();
    fixture.componentInstance.close();
    expect((loader.mock.calls[0][0] as AbortSignal).aborted).toBe(true);
    resolve(new ArrayBuffer(4)); await Promise.resolve();
    expect(urls.createObjectURL).not.toHaveBeenCalled();
    expect(fixture.componentInstance.actionBusy()).toBe(false);
  });

  it('reports permission expiry without automatic retries or private response details', async () => {
    const urls = mockBlobUrls();
    const loader = vi.fn().mockRejectedValue({ status: 403, message: 'private signed URL', error: 'private body' });
    fixture.componentRef.setInput('documentLoader', loader);
    fixture.componentInstance.download(); await Promise.resolve();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(urls.createObjectURL).not.toHaveBeenCalled();
    expect(fixture.componentInstance.actionError()).toContain('expired');
    expect(fixture.componentInstance.actionError()).not.toContain('private');
  });
});
