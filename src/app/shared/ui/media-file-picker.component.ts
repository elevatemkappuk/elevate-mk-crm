import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { SelectedFilePreviewComponent } from './selected-file-preview.component';

@Component({
  selector: 'app-media-file-picker',
  imports: [CommonModule, SelectedFilePreviewComponent],
  templateUrl: './media-file-picker.component.html',
  styleUrl: './media-file-picker.component.css',
})
export class MediaFilePickerComponent {
  readonly inputId = input.required<string>();
  readonly accept = input.required<string>();
  readonly title = input.required<string>();
  readonly instructions = input.required<string>();
  readonly supportedFormats = input.required<string>();
  readonly file = input<File | null>(null);
  readonly previewUrl = input<string | null>(null);
  readonly selected = output<File | null>();

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selected.emit(input.files?.[0] ?? null);
    input.value = '';
  }

  onFileDropped(event: DragEvent): void {
    event.preventDefault();
    this.selected.emit(event.dataTransfer?.files?.[0] ?? null);
  }
}
