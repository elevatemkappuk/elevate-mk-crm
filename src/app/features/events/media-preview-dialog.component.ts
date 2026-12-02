import { CommonModule } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';

import { EventMedia } from '../../core/events/events.types';

@Component({
  selector: 'app-media-preview-dialog',
  imports: [CommonModule],
  templateUrl: './media-preview-dialog.component.html',
  styleUrl: './media-preview-dialog.component.css',
})
export class MediaPreviewDialogComponent {
  readonly media = input.required<EventMedia>();
  readonly url = input.required<string | null>();
  readonly closed = output<void>();
  readonly failed = output<void>();
  readonly externalLoaded = signal(false);

  loadExternal(): void { this.externalLoaded.set(true); }
}
