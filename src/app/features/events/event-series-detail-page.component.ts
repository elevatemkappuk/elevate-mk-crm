import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventMedia, EventRecord, EventSeries, RecurrenceOccurrence } from '../../core/events/events.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventMediaWorkspaceComponent } from './event-media-workspace.component';
import { MediaPreviewDialogComponent } from './media-preview-dialog.component';

@Component({
  selector: 'app-event-series-detail-page',
  imports: [CommonModule, RouterLink, CrmSectionCardComponent, ConfirmationDialogComponent, EventMediaWorkspaceComponent, MediaPreviewDialogComponent, StateMessageComponent],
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
  readonly mediaError = signal<string | null>(null);
  readonly previewMedia = signal<EventMedia | null>(null);
  readonly previewError = signal(false);
  readonly loading = signal(true);
  readonly applying = signal(false);
  readonly error = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);
  readonly generationLimit = signal(100);
  readonly confirmGeneration = signal(false);

  readonly canRead = () => this.access.hasCapability('EVENTS_READ');
  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');

  constructor() { this.load(); }

  load(): void {
    if (!this.canRead()) { this.loading.set(false); this.error.set('You do not have permission to view this Event Series.'); return; }
    this.loading.set(true); this.error.set(null); this.operationError.set(null);
    forkJoin({ series: this.service.listSeries(), preview: this.service.recurrencePreview(this.id), events: this.service.list(), media: this.service.listSeriesMedia(this.id) })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => {
          const series = result.series.find(item => item.id === this.id) ?? null;
          this.series.set(series);
          this.preview.set(result.preview);
          this.generatedEvents.set(result.events.filter(event => event.series === this.id));
          this.media.set(result.media);
          this.mediaError.set(null);
          this.loading.set(false);
          if (!series) this.error.set('The Event Series could not be found.');
        },
        error: () => { this.error.set('The Event Series details could not be loaded.'); this.mediaError.set('Series media could not be loaded.'); this.loading.set(false); },
      });
  }

  applyOccurrences(): void {
    if (!this.canManage() || this.applying()) return;
    this.confirmGeneration.set(false);
    this.applying.set(true); this.operationError.set(null);
    this.service.generateOccurrences(this.id, this.generationLimit()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: events => { this.applying.set(false); this.toast.success('Occurrences applied', `${events.length} new occurrence${events.length === 1 ? '' : 's'} generated.`); this.load(); },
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

  openMediaPreview(item: EventMedia): void { this.previewError.set(false); this.previewMedia.set(item); }
  closeMediaPreview(): void { this.previewMedia.set(null); }
}
