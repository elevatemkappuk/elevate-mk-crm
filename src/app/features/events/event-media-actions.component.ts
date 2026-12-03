import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-event-media-actions',
  templateUrl: './event-media-actions.component.html',
  styleUrl: './event-media-actions.component.css',
})
export class EventMediaActionsComponent {
  readonly label = input.required<string>();
  readonly canManage = input(false);
  readonly canEdit = input(false);
  readonly showReorder = input(false);
  readonly showDownload = input(false);
  readonly downloadBusy = input(false);
  readonly reorderBusy = input(false);
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly layout = input<'card' | 'cover' | 'resource'>('card');
  readonly previewRequested = output<void>();
  readonly editRequested = output<void>();
  readonly removeRequested = output<void>();
  readonly downloadRequested = output<void>();
  readonly moveRequested = output<'up' | 'down'>();
}
