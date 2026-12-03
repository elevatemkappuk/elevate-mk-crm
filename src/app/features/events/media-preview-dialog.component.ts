import { CommonModule } from '@angular/common';
import { Component, OnChanges, OnDestroy, SimpleChanges, input, output, signal } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';
import { DocumentPreviewComponent, DocumentPreviewLoader } from '../../shared/ui/document-preview.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-media-preview-dialog',
  imports: [CommonModule, DocumentPreviewComponent, StatusBadgeComponent],
  templateUrl: './media-preview-dialog.component.html',
  styleUrl: './media-preview-dialog.component.css',
})
export class MediaPreviewDialogComponent implements OnChanges, OnDestroy {
  readonly media = input.required<EventMedia>();
  readonly url = input.required<string | null>();
  readonly documentLoader = input<DocumentPreviewLoader | null>(null);
  readonly closed = output<void>();
  readonly failed = output<void>();
  readonly externalLoaded = signal(false);
  readonly actionBusy = signal(false);
  readonly actionError = signal<string | null>(null);
  private action: AbortController | null = null;
  private pendingTab: Window | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['media'] || changes['url'] || changes['documentLoader']) {
      this.cancelAction(); this.actionError.set(null); this.externalLoaded.set(false);
    }
  }

  close(): void { this.cancelAction(); this.closed.emit(); }
  ngOnDestroy(): void { this.cancelAction(); }

  loadExternal(): void { this.externalLoaded.set(true); }
  isPdfDocument(): boolean {
    const media = this.media();
    return media.media_kind?.toUpperCase() === 'DOCUMENT'
      || media.mime_type?.toLowerCase() === 'application/pdf'
      || media.original_filename?.toLowerCase().endsWith('.pdf')
      || (media.purpose === 'RESOURCE' && media.source_type === 'UPLOAD');
  }
  fileSize(): string {
    const value = this.media().file_size;
    if (!value) return 'Size unavailable';
    const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0;
    while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
    return (size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)) + ' ' + units[index];
  }
  openInNewTab(): void {
    if (!this.documentLoader() || this.actionBusy()) return;
    // Reserve during the user gesture; only verified bytes will navigate this tab.
    const tab = window.open('about:blank', '_blank');
    if (!tab) { this.actionError.set('Allow a new tab for this document and try again.'); return; }
    tab.opener = null;
    this.pendingTab = tab;
    void this.exportDocument(tab);
  }
  download(): void {
    if (!this.documentLoader() || this.actionBusy()) return;
    void this.exportDocument(null);
  }

  private async exportDocument(tab: Window | null): Promise<void> {
    const loader = this.documentLoader();
    if (!loader) return;
    const controller = new AbortController();
    this.action = controller;
    this.actionBusy.set(true); this.actionError.set(null);
    try {
      const data = await loader(controller.signal);
      if (controller.signal.aborted || this.action !== controller) return;
      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      // Give the browser time to consume the navigation/download before revoking.
      // This bounded cleanup survives closing the dialog immediately after clicking.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (tab) {
        if (tab.closed) { URL.revokeObjectURL(url); return; }
        tab.location.replace(url);
        this.pendingTab = null;
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = this.media().original_filename || this.media().title || 'document.pdf';
        link.rel = 'noopener noreferrer';
        document.body.append(link); link.click(); link.remove();
      }
    } catch (error) {
      if (this.action !== controller || controller.signal.aborted) return;
      this.pendingTab?.close(); this.pendingTab = null;
      const status = (error as { status?: number })?.status;
      this.actionError.set(status === 401 || status === 403
        ? 'Your document access has expired or is no longer permitted. Retry to check access again.'
        : 'The document could not be retrieved. Check your connection and try again.');
      this.failed.emit();
    } finally {
      if (this.action === controller) { this.action = null; this.actionBusy.set(false); }
    }
  }

  private cancelAction(): void {
    this.action?.abort(); this.action = null;
    this.pendingTab?.close(); this.pendingTab = null;
    this.actionBusy.set(false);
  }
}
