import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-selected-file-preview',
  imports: [CommonModule],
  templateUrl: './selected-file-preview.component.html',
  styleUrl: './selected-file-preview.component.css',
})
export class SelectedFilePreviewComponent {
  readonly file = input.required<File>();
  readonly previewUrl = input<string | null>(null);
  readonly inputId = input.required<string>();
  readonly removed = output<void>();

  fileType(): string {
    const type = this.file().type.toLowerCase();
    if (type === 'image/jpeg') return 'JPEG image';
    if (type === 'image/png') return 'PNG image';
    if (type === 'image/webp') return 'WebP image';
    if (type === 'video/mp4') return 'MP4 video';
    if (type === 'application/pdf') return 'PDF document';
    return type ? type.split('/').pop()?.toUpperCase() ?? 'File' : 'File';
  }

  fileSize(): string {
    let size = this.file().size;
    const units = ['bytes', 'KB', 'MB', 'GB'];
    let index = 0;
    while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
    return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`;
  }
}
