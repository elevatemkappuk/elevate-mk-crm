import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { EventMediaActionsComponent } from './event-media-actions.component';
import { EventMediaCardComponent } from './event-media-card.component';

@Component({
  selector: 'app-event-media-workspace',
  imports: [CommonModule, CrmSectionCardComponent, StatusBadgeComponent, EventMediaActionsComponent, EventMediaCardComponent],
  templateUrl: './event-media-workspace.component.html',
  styleUrl: './event-media-workspace.component.css',
})
export class EventMediaWorkspaceComponent {
  readonly media = input.required<readonly EventMedia[]>();
  readonly canManage = input(false);
  readonly canEdit = input(false);
  readonly canAddGallery = input(false);
  readonly canReorder = input(false);
  readonly reorderBusy = input(false);
  readonly downloadBusyId = input<number | null>(null);
  readonly previewUrl = input.required<(item: EventMedia) => string | null>();
  readonly addRequested = output<EventMedia['purpose']>();
  readonly previewRequested = output<EventMedia>();
  readonly editRequested = output<EventMedia>();
  readonly removeRequested = output<EventMedia>();
  readonly moveRequested = output<{ item: EventMedia; direction: 'up' | 'down' }>();
  readonly downloadRequested = output<EventMedia>();

  byPurpose(purpose: EventMedia['purpose']): EventMedia[] {
    return this.media()
      .filter(item => item.purpose === purpose)
      .sort((left, right) => left.display_order - right.display_order || left.id - right.id);
  }

  label(item: EventMedia): string {
    return item.title || item.original_filename || (item.external_provider ? `${item.external_provider} video` : 'Untitled media');
  }

  coverMetadata(item: EventMedia): string {
    const filename = item.original_filename && item.original_filename !== this.label(item) ? item.original_filename : null;
    return [filename, this.kindLabel(item.media_kind), this.fileSize(item.file_size)].filter(Boolean).join(' · ');
  }

  documentType(item: EventMedia): string {
    const mime = item.mime_type?.toLowerCase();
    const extension = item.original_filename?.split('.').pop()?.toLowerCase();
    if (mime === 'application/pdf' || extension === 'pdf') return 'PDF document';
    if (['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime ?? '') || ['doc', 'docx'].includes(extension ?? '')) return 'Word document';
    if (['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'].includes(mime ?? '') || ['xls', 'xlsx', 'csv'].includes(extension ?? '')) return extension === 'csv' || mime === 'text/csv' ? 'CSV spreadsheet' : 'Excel spreadsheet';
    if (['application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'].includes(mime ?? '') || ['ppt', 'pptx'].includes(extension ?? '')) return 'PowerPoint presentation';
    if (mime === 'text/plain' || extension === 'txt') return 'Text document';
    return 'Document';
  }

  accessLabel(value: EventMedia['access_mode']): string {
    return ({ PUBLIC: 'Public', MEMBERS_ONLY: 'Members only', REGISTERED_ATTENDEES: 'Registered attendees', INVITATION_ONLY: 'Invitation only', STAFF_ONLY: 'Staff only' } as Record<EventMedia['access_mode'], string>)[value];
  }

  kindLabel(value: EventMedia['media_kind']): string { return ({ IMAGE: 'Image', VIDEO: 'Video', DOCUMENT: 'Document' } as Record<EventMedia['media_kind'], string>)[value]; }
  fileSize(value: number | null): string { if (value === null || value <= 0) return 'Size unavailable'; const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0; while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; } return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`; }
}
