import { Component, effect, input, output } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { MediaFilePickerComponent } from '../../shared/ui/media-file-picker.component';
import { VenuePhoto } from '../../core/venues/venue.types';

export type VenuePhotoWriteMode = 'cover' | 'gallery' | 'replace' | 'edit';
export interface VenuePhotoDraft { file: File | null; title: string; caption: string; alt_text: string; }

@Component({
  selector: 'app-venue-photo-write-drawer',
  imports: [CrmDrawerComponent, MediaFilePickerComponent],
  templateUrl: './venue-photo-write-drawer.component.html',
  styleUrl: './venue-photo-write-drawer.component.css',
})
export class VenuePhotoWriteDrawerComponent {
  readonly mode = input.required<VenuePhotoWriteMode>();
  readonly photo = input<VenuePhoto | null>(null);
  readonly selectedFile = input<File | null>(null);
  readonly previewUrl = input<string | null>(null);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly canManage = input(false);
  readonly closed = output<void>();
  readonly fileChosen = output<File | null>();
  readonly submitted = output<VenuePhotoDraft>();
  readonly formId = `venue-photo-form-${Math.random().toString(36).slice(2)}`;
  draft: VenuePhotoDraft = { file: null, title: '', caption: '', alt_text: '' };
  submittedOnce = false;

  constructor() {
    effect(() => {
      const photo = this.photo();
      this.draft = { file: null, title: photo?.title || '', caption: photo?.caption || '', alt_text: photo?.alt_text || '' };
      this.submittedOnce = false;
    });
    effect(() => {
      if (this.error()) this.submittedOnce = false;
    });
  }

  title(): string { return this.mode() === 'edit' ? 'Edit photograph' : this.mode() === 'replace' ? (this.photo()?.is_cover ? 'Replace cover' : 'Replace photograph') : this.mode() === 'cover' ? 'Add cover photograph' : 'Add gallery photograph'; }
  description(): string { return this.mode() === 'edit' ? 'Update the descriptive details for this staff-only photograph.' : this.mode() === 'replace' ? 'Replace this photograph while preserving its identity and gallery position.' : 'Add a staff-only Venue or Space photograph.'; }
  isUpload(): boolean { return this.mode() !== 'edit'; }
  canSubmit(): boolean { return this.canManage() && !this.submittedOnce && (this.mode() === 'edit' || Boolean(this.selectedFile())); }
  submit(form: HTMLFormElement): void {
    if (!this.canSubmit() || !form.reportValidity()) return;
    this.submittedOnce = true;
    this.submitted.emit({ ...this.draft, file: this.selectedFile() });
  }
}
