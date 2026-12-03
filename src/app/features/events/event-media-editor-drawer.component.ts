import { Component, input, output } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { EventMediaSummaryComponent } from './event-media-summary.component';

export interface EventMediaDraft {
  title: string;
  caption: string;
  alt_text: string;
  access_mode: EventMedia['access_mode'];
  display_order: number;
}

export type EventMediaDraftField = 'title' | 'caption' | 'alt_text' | 'access_mode';

@Component({
  selector: 'app-event-media-editor-drawer',
  imports: [CrmDrawerComponent, EventMediaSummaryComponent],
  templateUrl: './event-media-editor-drawer.component.html',
  styleUrl: './event-media-editor-drawer.component.css',
})
export class EventMediaEditorDrawerComponent {
  readonly media = input.required<EventMedia>();
  readonly draft = input.required<EventMediaDraft>();
  readonly previewUrl = input<string | null>(null);
  readonly busy = input(false);
  readonly closed = output<void>();
  readonly previewRequested = output<EventMedia>();
  readonly draftChanged = output<{ field: EventMediaDraftField; value: string }>();
  readonly saveRequested = output<void>();
}
