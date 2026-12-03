import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';

@Component({
  selector: 'app-event-media-summary',
  imports: [CommonModule, StatusBadgeComponent],
  templateUrl: './event-media-summary.component.html',
  styleUrl: './event-media-summary.component.css',
})
export class EventMediaSummaryComponent {
  readonly media = input.required<EventMedia>();
  readonly previewUrl = input<string | null>(null);
  readonly previewRequested = output<void>();

  displayName(): string {
    const item = this.media();
    return item.title.trim() || item.original_filename.trim() || (this.isExternalVideo() ? `${this.providerName()} video` : '') || 'Media item';
  }

  hasDistinctFilename(): boolean {
    const item = this.media();
    return !!item.title.trim() && !!item.original_filename.trim() && item.title.trim() !== item.original_filename.trim();
  }

  mediaType(): string {
    const item = this.media();
    if (item.source_type === 'EXTERNAL') return `${this.providerName()} video`;
    if (item.media_kind === 'IMAGE') return 'Image';
    if (item.media_kind === 'VIDEO') return 'Video';
    const mime = item.mime_type.toLowerCase();
    const extension = item.original_filename.split('.').pop()?.toLowerCase();
    if (mime === 'application/pdf' || extension === 'pdf') return 'PDF document';
    if (['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime) || ['doc', 'docx'].includes(extension ?? '')) return 'Word document';
    if (['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'].includes(mime) || ['xls', 'xlsx', 'csv'].includes(extension ?? '')) return extension === 'csv' || mime === 'text/csv' ? 'CSV spreadsheet' : 'Excel spreadsheet';
    if (['application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'].includes(mime) || ['ppt', 'pptx'].includes(extension ?? '')) return 'PowerPoint presentation';
    if (mime === 'text/plain' || extension === 'txt') return 'Text document';
    return 'Document';
  }

  sizeLabel(): string {
    const value = this.media().file_size;
    if (this.media().source_type === 'EXTERNAL') return 'External media';
    if (value === null || value <= 0) return 'Size unavailable';
    const units = ['bytes', 'KB', 'MB', 'GB'];
    let size = value;
    let index = 0;
    while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
    return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`;
  }

  accessLabel(): string {
    return ({ PUBLIC: 'Public', MEMBERS_ONLY: 'Members only', REGISTERED_ATTENDEES: 'Registered attendees', INVITATION_ONLY: 'Invitation only', STAFF_ONLY: 'Staff only' } as Record<EventMedia['access_mode'], string>)[this.media().access_mode];
  }

  isUploadedVideo(): boolean { return this.media().source_type === 'UPLOAD' && this.media().media_kind === 'VIDEO'; }
  isExternalVideo(): boolean { return this.media().source_type === 'EXTERNAL' && this.media().media_kind === 'VIDEO'; }
  isImage(): boolean { return this.media().source_type === 'UPLOAD' && this.media().media_kind === 'IMAGE'; }
  isDocument(): boolean { return this.media().media_kind === 'DOCUMENT'; }

  providerName(): string {
    const provider = this.media().external_provider.toUpperCase();
    return provider === 'YOUTUBE' ? 'YouTube' : provider === 'VIMEO' ? 'Vimeo' : '';
  }
}
