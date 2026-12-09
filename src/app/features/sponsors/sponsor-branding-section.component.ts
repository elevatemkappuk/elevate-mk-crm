import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorBranding, Sponsor } from '../../core/sponsors/sponsors.types';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { MediaFilePickerComponent } from '../../shared/ui/media-file-picker.component';
import { ToastService } from '../../shared/ui/toast.service';
import { EventMediaActionsComponent } from '../events/event-media-actions.component';

type BrandingEditorMode = 'upload' | 'replace' | 'metadata';

@Component({
  selector: 'app-sponsor-branding-section',
  imports: [CommonModule, ConfirmationDialogComponent, CrmDrawerComponent, EventMediaActionsComponent, MediaFilePickerComponent],
  templateUrl: './sponsor-branding-section.component.html',
  styleUrl: './sponsor-branding-section.component.css',
})
export class SponsorBrandingSectionComponent {
  private readonly service = inject(SponsorsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly sponsor = input.required<Sponsor>();
  readonly canManage = input(false);
  readonly changed = output<void>();
  readonly items = signal<SponsorBranding[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly editorMode = signal<BrandingEditorMode | null>(null);
  readonly editorTarget = signal<SponsorBranding | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly selectedPreviewUrl = signal<string | null>(null);
  readonly altText = signal('');
  readonly removeTarget = signal<SponsorBranding | null>(null);
  readonly previewErrors = signal<Record<number, boolean>>({});
  readonly previewAttempts = signal<Record<number, number>>({});
  private requestVersion = 0;
  private previouslyManaged = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.releaseSelectedPreview());
    effect(() => {
      const sponsor = this.sponsor();
      const managed = this.canManage();
      const lostManagement = this.previouslyManaged && !managed;
      if (lostManagement) {
        this.requestVersion += 1;
        this.items.set([]);
        this.editorMode.set(null);
        this.editorTarget.set(null);
        this.removeTarget.set(null);
        this.clearSelectedFile();
      }
      this.previouslyManaged = managed;
      if (!lostManagement) untracked(() => this.load(sponsor.id));
    });
  }

  load(sponsorId = this.sponsor().id): void {
    const version = ++this.requestVersion;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.service.branding(sponsorId, 'active').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => {
        if (version !== this.requestVersion) return;
        // Historical records remain available through authorised history APIs,
        // but this panel represents only the current logo.
        this.items.set(items.filter(item => item.is_active));
        this.previewErrors.set({});
        this.previewAttempts.set({});
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        if (version !== this.requestVersion) return;
        this.items.set([]);
        this.loading.set(false);
        this.errorMessage.set(parseApiValidationError(error).summary ?? 'Sponsor branding could not be loaded.');
      },
    });
  }

  get activeItems(): SponsorBranding[] { return this.items().filter(item => item.is_active); }
  get historicalItems(): SponsorBranding[] { return this.items().filter(item => !item.is_active); }
  mutationAllowed(): boolean { return this.canManage() && !this.sponsor().is_archived; }

  openUpload(): void {
    if (!this.mutationAllowed()) return;
    this.editorMode.set('upload'); this.editorTarget.set(null); this.clearSelectedFile(); this.altText.set(''); this.errorMessage.set(null);
  }

  openReplace(item: SponsorBranding): void {
    if (!this.mutationAllowed() || !item.is_active) return;
    this.editorMode.set('replace'); this.editorTarget.set(item); this.clearSelectedFile(); this.altText.set(item.alt_text); this.errorMessage.set(null);
  }

  openMetadata(item: SponsorBranding): void {
    if (!this.mutationAllowed() || !item.is_active) return;
    this.editorMode.set('metadata'); this.editorTarget.set(item); this.clearSelectedFile(); this.altText.set(item.alt_text); this.errorMessage.set(null);
  }

  closeEditor(): void { if (!this.saving()) { this.editorMode.set(null); this.editorTarget.set(null); this.clearSelectedFile(); } }
  setFile(file: File | null): void {
    this.releaseSelectedPreview();
    this.selectedFile.set(file);
    if (file?.type.startsWith('image/')) this.selectedPreviewUrl.set(URL.createObjectURL(file));
  }
  setAltText(value: string): void { this.altText.set(value); }
  editorTitle(): string { return this.editorMode() === 'replace' ? 'Replace logo' : this.editorMode() === 'metadata' ? 'Edit alternative text' : 'Upload logo'; }
  editorSubmitLabel(): string { return this.editorMode() === 'replace' ? 'Replace logo' : this.editorMode() === 'metadata' ? 'Save alternative text' : 'Upload logo'; }
  editorNeedsFile(): boolean { return this.editorMode() !== 'metadata'; }

  saveEditor(): void {
    const mode = this.editorMode();
    const target = this.editorTarget();
    const sponsor = this.sponsor();
    if (!mode || !this.mutationAllowed() || this.saving() || (this.editorNeedsFile() && !this.selectedFile())) return;
    const mutationVersion = this.requestVersion;
    this.saving.set(true); this.errorMessage.set(null);
    const request = mode === 'upload'
      ? this.service.uploadBranding(sponsor.id, this.selectedFile()!, sponsor.revision, this.altText().trim())
      : this.service.updateBranding(sponsor.id, target!.id, {
        expected_revision: target!.revision,
        expected_sponsor_revision: sponsor.revision,
        alt_text: this.altText().trim(),
        ...(mode === 'replace' ? { file: this.selectedFile()! } : {}),
      });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (mutationVersion !== this.requestVersion || !this.canManage()) { this.clearProtectedState(); return; }
        this.saving.set(false); this.closeEditor(); this.toast.success(mode === 'metadata' ? 'Branding details saved' : mode === 'replace' ? 'Branding replaced' : 'Branding uploaded'); this.load(sponsor.id); this.changed.emit();
      },
      error: error => this.handleError(error),
    });
  }

  requestRemove(item: SponsorBranding): void { if (this.mutationAllowed() && item.is_active) this.removeTarget.set(item); }
  cancelRemove(): void { if (!this.saving()) this.removeTarget.set(null); }

  confirmRemove(): void {
    const item = this.removeTarget();
    const sponsor = this.sponsor();
    if (!item || !this.mutationAllowed() || this.saving()) return;
    const mutationVersion = this.requestVersion;
    this.saving.set(true); this.errorMessage.set(null);
    this.service.removeBranding(sponsor.id, item.id, item.revision, sponsor.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (mutationVersion !== this.requestVersion || !this.canManage()) { this.clearProtectedState(); return; }
        this.saving.set(false);
        this.removeTarget.set(null);
        // Invalidate any older branding response and clear the old protected
        // image before asking the API for the new active projection.
        this.requestVersion += 1;
        this.items.set([]);
        this.previewErrors.set({});
        this.previewAttempts.set({});
        this.toast.success('Sponsor logo removed');
        this.load(sponsor.id);
        this.changed.emit();
      },
      error: error => {
        this.saving.set(false);
        this.handleError(error);
        const parsed = parseApiValidationError(error);
        this.toast.error('Could not remove Sponsor logo', parsed.summary ?? 'Refresh the Sponsor and try again.');
      },
    });
  }

  removeDialogTitle(): string { return 'Remove Sponsor logo?'; }
  removeDialogMessage(): string { return "This will remove the Sponsor's current logo. Logos preserved for completed Events will remain unchanged."; }
  removeDialogIconPath(): string { return 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'; }

  previewUrl(item: SponsorBranding): string {
    const attempt = this.previewAttempts()[item.id] ?? 0;
    if (!attempt) return item.preview_url;
    return `${item.preview_url}${item.preview_url.includes('?') ? '&' : '?'}preview_attempt=${attempt}`;
  }

  previewFailed(item: SponsorBranding): boolean { return this.previewErrors()[item.id] === true; }
  markPreviewFailed(item: SponsorBranding): void { this.previewErrors.update(values => ({ ...values, [item.id]: true })); }
  retryPreview(item: SponsorBranding): void { this.previewErrors.update(values => ({ ...values, [item.id]: false })); this.previewAttempts.update(values => ({ ...values, [item.id]: (values[item.id] ?? 0) + 1 })); }
  openPreview(item: SponsorBranding): void { if (!this.previewFailed(item)) window.open(this.previewUrl(item), '_blank', 'noopener,noreferrer'); }
  formatMimeType(value: string): string { const labels: Record<string, string> = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP' }; return labels[value.toLowerCase()] ?? value; }
  formatBytes(value: number): string { if (!value) return 'Size unavailable'; const units = ['bytes', 'KB', 'MB', 'GB']; let size = value; let index = 0; while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; } return `${size >= 10 || index === 0 ? Math.round(size) : size.toFixed(1)} ${units[index]}`; }

  private handleError(error: unknown): void { this.saving.set(false); const parsed = parseApiValidationError(error); this.errorMessage.set(parsed.summary ?? 'The branding change could not be completed. Refresh and try again.'); }
  private clearSelectedFile(): void { this.releaseSelectedPreview(); this.selectedFile.set(null); }
  private releaseSelectedPreview(): void { const url = this.selectedPreviewUrl(); if (url) URL.revokeObjectURL(url); this.selectedPreviewUrl.set(null); }
  private clearProtectedState(): void { this.requestVersion += 1; this.items.set([]); this.editorMode.set(null); this.editorTarget.set(null); this.clearSelectedFile(); this.removeTarget.set(null); this.saving.set(false); this.errorMessage.set('Sponsor access is no longer available.'); }
}

