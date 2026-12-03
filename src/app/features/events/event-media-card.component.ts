import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { EventMediaActionsComponent } from './event-media-actions.component';

@Component({
  selector: 'app-event-media-card',
  imports: [CommonModule, StatusBadgeComponent, EventMediaActionsComponent],
  templateUrl: './event-media-card.component.html',
  styleUrl: './event-media-card.component.css',
})
export class EventMediaCardComponent {
  readonly item = input.required<EventMedia>();
  readonly previewUrl = input<string | null>(null);
  readonly canManage = input(false);
  readonly canEdit = input(false);
  readonly canReorder = input(false);
  readonly reorderBusy = input(false);
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly previewRequested = output<void>();
  readonly editRequested = output<void>();
  readonly removeRequested = output<void>();
  readonly moveRequested = output<'up' | 'down'>();

  label(): string { const item = this.item(); return item.title || item.original_filename || (item.external_provider ? `${item.external_provider} video` : 'Untitled media'); }
  kindLabel(): string { return ({ IMAGE: 'Image', VIDEO: 'Video', DOCUMENT: 'Document' } as Record<EventMedia['media_kind'], string>)[this.item().media_kind]; }
  accessLabel(): string { return ({ PUBLIC: 'Public', MEMBERS_ONLY: 'Members only', REGISTERED_ATTENDEES: 'Registered attendees', INVITATION_ONLY: 'Invitation only', STAFF_ONLY: 'Staff only' } as Record<EventMedia['access_mode'], string>)[this.item().access_mode]; }
  fileSize(): string {
    const value = this.item().file_size;
    if (!value) return 'External reference';
    const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0;
    while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
    return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`;
  }
  isUploadedVideo(): boolean { return this.item().source_type === 'UPLOAD' && this.item().media_kind === 'VIDEO'; }
  isExternalVideo(): boolean { return this.item().source_type === 'EXTERNAL' && this.item().media_kind === 'VIDEO'; }
}
