import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

import { EventMedia } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { SelectedFilePreviewComponent } from '../../shared/ui/selected-file-preview.component';
import { normalizeExternalVideoReference } from './external-video-reference';

@Component({
  selector: 'app-event-media-composer-drawer',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, SelectedFilePreviewComponent],
  templateUrl: './event-media-composer-drawer.component.html',
  styleUrl: './event-media-composer-drawer.component.css',
})
export class EventMediaComposerDrawerComponent {
  readonly purpose = input.required<EventMedia['purpose']>();
  readonly form = input.required<FormGroup>();
  readonly formId = input.required<string>();
  readonly selectedFile = input<File | null>(null);
  readonly previewUrl = input<string | null>(null);
  readonly accept = input.required<string>();
  readonly uploadDescription = input.required<string>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  readonly submitted = output<void>();
  readonly sourceChanged = output<'UPLOAD' | 'EXTERNAL'>();
  readonly kindChanged = output<EventMedia['media_kind']>();
  readonly providerChanged = output<'YOUTUBE' | 'VIMEO'>();
  readonly fileChosen = output<File | null>();

  sourceType(): 'UPLOAD' | 'EXTERNAL' { return this.form().get('source_type')?.value === 'EXTERNAL' ? 'EXTERNAL' : 'UPLOAD'; }
  mediaKind(): EventMedia['media_kind'] { return this.form().get('media_kind')?.value ?? 'IMAGE'; }
  provider(): 'YOUTUBE' | 'VIMEO' { return this.form().get('external_provider')?.value === 'VIMEO' ? 'VIMEO' : 'YOUTUBE'; }
  providerName(): string { return this.provider() === 'YOUTUBE' ? 'YouTube' : 'Vimeo'; }
  providerPlaceholder(): string { return this.provider() === 'YOUTUBE' ? 'Paste a YouTube video URL or ID' : 'Paste a Vimeo video URL or ID'; }
  normalizedVideoId(): string | null {
    return normalizeExternalVideoReference(this.provider(), String(this.form().get('external_video_id')?.value ?? ''));
  }
  referenceInvalid(): boolean {
    const control = this.form().get('external_video_id');
    return !!control?.invalid && (control.dirty || control.touched);
  }
  referenceError(): string {
    const control = this.form().get('external_video_id');
    if (control?.hasError('required')) return `Enter a ${this.providerName()} URL or video ID.`;
    if (control?.hasError('externalVideoReference')) return `Enter a supported ${this.providerName()} video URL or ID.`;
    return '';
  }
  onFileSelected(event: Event): void { this.fileChosen.emit((event.target as HTMLInputElement).files?.[0] ?? null); }
  onFileDropped(event: DragEvent): void { event.preventDefault(); this.fileChosen.emit(event.dataTransfer?.files?.[0] ?? null); }
}
