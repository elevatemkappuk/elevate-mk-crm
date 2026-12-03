import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { downloadProtectedMedia } from '../../core/media/download-protected-media';
import { EventMedia, EventRecord, EventSeries, RecurrenceOccurrence } from '../../core/events/events.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventMediaDraft, EventMediaDraftField, EventMediaEditorDrawerComponent } from './event-media-editor-drawer.component';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';
import { DocumentPreviewLoader } from '../../shared/ui/document-preview.component';

@Component({
  selector: 'app-event-series-detail-page',
  imports: [CommonModule, RouterLink, CrmSectionCardComponent, ConfirmationDialogComponent, EventMediaWorkspaceComponent, EventMediaEditorDrawerComponent, MediaPreviewDialogComponent, StateMessageComponent],
  templateUrl: './event-series-detail-page.component.html',
  styleUrl: './event-series-detail-page.component.css',
})
export class EventSeriesDetailPageComponent {
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly series = signal<EventSeries | null>(null);
  readonly preview = signal<RecurrenceOccurrence[]>([]);
  readonly generatedEvents = signal<EventRecord[]>([]);
  readonly media = signal<EventMedia[]>([]);
  readonly mediaDrafts = signal<Record<number, EventMediaDraft>>({});
  readonly editingMedia = signal<EventMedia | null>(null);
  readonly mediaEditingBusyId = signal<number | null>(null);
  readonly mediaError = signal<string | null>(null);
  readonly previewMedia = signal<EventMedia | null>(null);
  readonly previewError = signal(false);
  readonly loading = signal(true);
  readonly applying = signal(false);
  readonly mediaReordering = signal(false);
  readonly mediaDownloadingId = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);
  readonly generationLimit = signal(100);
  readonly confirmGeneration = signal(false);
  private readonly pdfLoaders = new Map<number, DocumentPreviewLoader>();
  private readonly pdfRequests = new Set<AbortController>();
  private requestVersion = 0;
  private mediaDownloadVersion = 0;

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');
  readonly canManageSeriesMedia = () => this.access.hasCapability('EVENTS_MEDIA_MANAGE') && !!this.series()?.is_active;

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.canRead()) untracked(() => {
        this.requestVersion++;
        this.cancelPdfRequests(); this.pdfLoaders.clear();
        this.series.set(null);
        if (this.preview().length) this.preview.set([]);
        if (this.generatedEvents().length) this.generatedEvents.set([]);
        if (this.media().length) this.media.set([]);
        this.mediaDrafts.set({}); this.editingMedia.set(null); this.mediaEditingBusyId.set(null);
        this.mediaDownloadingId.set(null);
        this.mediaDownloadVersion++;
        this.previewMedia.set(null); this.previewError.set(false);
        this.confirmGeneration.set(false); this.applying.set(false);
        this.mediaError.set(null); this.operationError.set(null);
        this.loading.set(false);
        this.error.set(ready ? 'You do not have permission to view this Event Series.' : null);
      });
    });
    this.destroyRef.onDestroy(() => { this.cancelPdfRequests(); this.pdfLoaders.clear(); });
    this.load();
  }

  load(): void {
    if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view this Event Series.'); return; }
    const version = ++this.requestVersion;
    this.loading.set(true); this.error.set(null); this.operationError.set(null);
    forkJoin({ series: this.service.listSeries(), preview: this.service.recurrencePreview(this.id), events: this.service.list(), media: this.service.listSeriesMedia(this.id) })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => {
          if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return;
          const series = result.series.find(item => item.id === this.id) ?? null;
          this.series.set(series);
          this.preview.set(result.preview);
          this.generatedEvents.set(result.events.filter(event => event.series === this.id));
          this.media.set(result.media);
          this.mediaDrafts.set(Object.fromEntries(result.media.map(item => [item.id, this.toMediaDraft(item)])));
          this.mediaError.set(null);
          this.loading.set(false);
          if (!series) this.error.set('The Event Series could not be found.');
        },
        error: () => { if (version !== this.requestVersion || !this.canRead()) return; this.error.set('The Event Series details could not be loaded.'); this.mediaError.set('Series media could not be loaded.'); this.loading.set(false); },
      });
  }

  applyOccurrences(): void {
    if (!this.canManage() || this.applying()) return;
    this.confirmGeneration.set(false);
    this.applying.set(true); this.operationError.set(null);
    this.service.generateOccurrences(this.id, this.generationLimit()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: events => { if (!this.canRead() || !this.canManage() || this.access.status() !== 'ready') return; this.applying.set(false); this.toast.success('Occurrences applied', `${events.length} new occurrence${events.length === 1 ? '' : 's'} generated.`); this.load(); },
      error: () => { this.applying.set(false); this.operationError.set('Occurrences could not be generated. Check the series boundary and your permissions.'); },
    });
  }

  requestApplyOccurrences(): void { if (this.canManage() && !this.applying()) this.confirmGeneration.set(true); }
  cancelApplyOccurrences(): void { if (!this.applying()) this.confirmGeneration.set(false); }

  setLimit(value: string): void { const parsed = Number(value); if (Number.isFinite(parsed)) this.generationLimit.set(Math.min(100, Math.max(1, Math.floor(parsed)))); }

  recurrenceLabel(): string {
    const series = this.series();
    if (!series) return '';
    try {
      const rule = JSON.parse(series.recurrence_rule) as { frequency?: string; interval?: number };
      const frequency = rule.frequency === 'ANNUALLY' ? 'year' : rule.frequency === 'MONTHLY' ? 'month' : 'week';
      return `Every ${rule.interval || 1} ${frequency}${rule.interval === 1 ? '' : 's'}`;
    } catch { return 'Recurrence rule unavailable'; }
  }

  eventFor(occurrence: RecurrenceOccurrence): EventRecord | undefined {
    return this.generatedEvents().find(event => event.series_occurrence_key === occurrence.occurrence_key);
  }

  mediaPreviewUrl(item: EventMedia): string | null {
    if (item.source_type === 'UPLOAD') return this.service.seriesMediaPreviewUrl(this.id, item.id);
    if (item.external_provider === 'YOUTUBE') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.external_video_id)}?rel=0`;
    if (item.external_provider === 'VIMEO') return `https://player.vimeo.com/video/${encodeURIComponent(item.external_video_id)}`;
    return null;
  }
  pdfPreviewLoader(item: EventMedia): DocumentPreviewLoader | null {
    if (!this.isPdfUpload(item)) return null;
    const existing = this.pdfLoaders.get(item.id);
    if (existing) return existing;
    const loader: DocumentPreviewLoader = async signal => {
      if (!this.canRead() || this.access.status() !== 'ready') throw { status: 403 };
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) controller.abort();
      this.pdfRequests.add(controller);
      try { return await firstValueFrom(this.service.seriesMediaPreviewData(this.id, item.id, controller.signal)); }
      finally { signal.removeEventListener('abort', abort); this.pdfRequests.delete(controller); }
    };
    this.pdfLoaders.set(item.id, loader);
    return loader;
  }
  private isPdfUpload(item: EventMedia): boolean {
    return item.source_type === 'UPLOAD' && (
      item.media_kind === 'DOCUMENT'
      || item.mime_type?.toLowerCase() === 'application/pdf'
      || item.original_filename?.toLowerCase().endsWith('.pdf')
      || item.purpose === 'RESOURCE'
    );
  }

  openMediaPreview(item: EventMedia): void { if (!this.canRead()) return; this.cancelPdfRequests(); this.previewError.set(false); this.previewMedia.set(item); }
  openMediaEditor(item: EventMedia): void { if (this.canManageSeriesMedia()) this.editingMedia.set(item); }
  previewMediaFromEditor(item: EventMedia): void { if (this.mediaEditingBusyId()) return; this.editingMedia.set(null); this.openMediaPreview(item); }
  closeMediaEditor(): void { if (!this.mediaEditingBusyId()) this.editingMedia.set(null); }
  mediaDraft(id: number): EventMediaDraft {
    return this.mediaDrafts()[id] ?? (this.media().find(item => item.id === id) ? this.toMediaDraft(this.media().find(item => item.id === id)!) : { title: '', caption: '', alt_text: '', access_mode: 'STAFF_ONLY', display_order: 0 });
  }
  updateMediaDraft(id: number, field: EventMediaDraftField, value: string): void {
    const existing = this.mediaDraft(id);
    this.mediaDrafts.update(drafts => ({ ...drafts, [id]: { ...existing, [field]: field === 'access_mode' ? value as EventMedia['access_mode'] : value } }));
  }
  saveMediaDetails(item: EventMedia): void {
    if (!this.canManageSeriesMedia() || this.mediaEditingBusyId() !== null) return;
    const draft = this.mediaDraft(item.id);
    this.mediaEditingBusyId.set(item.id);
    this.service.updateSeriesMedia(this.id, item.id, { title: draft.title, caption: draft.caption, alt_text: draft.alt_text, access_mode: draft.access_mode }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        if (!this.canManageSeriesMedia() || this.access.status() !== 'ready') { this.mediaEditingBusyId.set(null); return; }
        this.media.update(items => items.map(current => current.id === updated.id ? { ...updated } : current));
        this.mediaDrafts.update(drafts => ({ ...drafts, [updated.id]: this.toMediaDraft(updated) }));
        this.mediaEditingBusyId.set(null); this.editingMedia.set(null);
        this.toast.success('Media updated', 'The Event Series media details have been saved.');
      },
      error: () => { this.mediaEditingBusyId.set(null); this.toast.error('Media not updated', 'The media details could not be saved. Your changes are still available in the editor.'); },
    });
  }
  downloadResource(item: EventMedia): void {
    if (!this.canRead() || this.access.status() !== 'ready' || item.purpose !== 'RESOURCE' || item.source_type !== 'UPLOAD' || this.mediaDownloadingId() !== null) return;
    const downloadVersion = ++this.mediaDownloadVersion;
    this.mediaDownloadingId.set(item.id);
    this.service.seriesMediaPreviewData(this.id, item.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        if (downloadVersion !== this.mediaDownloadVersion || !this.canRead() || this.access.status() !== 'ready') return;
        try { downloadProtectedMedia(data, item.original_filename || item.title || 'series-resource', item.mime_type); }
        catch { this.toast.error('Download failed', 'The resource could not be prepared for download.'); }
        finally { this.mediaDownloadingId.set(null); }
      },
      error: () => {
        if (downloadVersion !== this.mediaDownloadVersion) return;
        this.mediaDownloadingId.set(null);
        this.toast.error('Download unavailable', 'This resource could not be retrieved with your current access.');
      },
    });
  }
  moveMedia(item: EventMedia, direction: 'up' | 'down'): void {
    if (!this.canManageSeriesMedia() || this.mediaReordering() || item.purpose !== 'GALLERY') return;
    const ordered = this.media().filter(value => value.purpose === 'GALLERY').sort((a, b) => a.display_order - b.display_order || a.id - b.id);
    const index = ordered.findIndex(value => value.id === item.id);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    const requestVersion = this.requestVersion;
    this.mediaReordering.set(true);
    this.service.updateSeriesMedia(this.id, item.id, { display_order: target }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (requestVersion !== this.requestVersion || !this.canManageSeriesMedia() || this.access.status() !== 'ready') { this.mediaReordering.set(false); return; }
        const reordered = [...ordered];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(target, 0, moved);
        const positions = new Map(reordered.map((mediaItem, position) => [mediaItem.id, position]));
        this.media.update(items => items.map(mediaItem => positions.has(mediaItem.id) ? { ...mediaItem, display_order: positions.get(mediaItem.id)! } : mediaItem));
        this.service.listSeriesMedia(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: media => {
            if (requestVersion === this.requestVersion && this.canRead() && this.access.status() === 'ready') this.media.set(media);
            this.mediaReordering.set(false);
            this.toast.success('Gallery reordered', 'The new media order has been saved.');
          },
          error: () => {
            this.mediaReordering.set(false);
            this.toast.error('Gallery updated', 'The order was saved, but the gallery could not be refreshed.');
          },
        });
      },
      error: () => {
        this.mediaReordering.set(false);
        this.toast.error('Gallery order not saved', 'The media order could not be changed. Your existing order has been kept.');
      },
    });
  }
  closeMediaPreview(): void { this.cancelPdfRequests(); this.previewMedia.set(null); }
  private cancelPdfRequests(): void { for (const request of this.pdfRequests) request.abort(); this.pdfRequests.clear(); }
  private toMediaDraft(item: EventMedia): EventMediaDraft { return { title: item.title, caption: item.caption, alt_text: item.alt_text, access_mode: item.access_mode, display_order: item.display_order }; }
}
