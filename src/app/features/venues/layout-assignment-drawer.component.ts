import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { LayoutType } from '../../core/catalogue/catalogue.types';
import { VenueLayoutCapacity, VenueSpaceLayoutCapacity } from '../../core/venues/venue.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { LayoutIllustrationComponent } from '../../shared/ui/layout-illustration.component';
import { ToastService } from '../../shared/ui/toast.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors } from '../../core/http/api-validation';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';

type LayoutAssignment = VenueLayoutCapacity | VenueSpaceLayoutCapacity;

@Component({
  selector: 'app-layout-assignment-drawer',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, LayoutIllustrationComponent, FieldErrorComponent],
  templateUrl: './layout-assignment-drawer.component.html',
  styleUrl: './layout-assignment-drawer.component.css',
})
export class LayoutAssignmentDrawerComponent implements OnInit {
  readonly assignment = input<LayoutAssignment | null>(null);
  readonly layoutTypes = input<readonly LayoutType[]>([]);
  readonly activeSlugs = input<ReadonlySet<string>>(new Set());
  readonly canManage = input(false);
  readonly canCatalogueManage = input(false);
  readonly busy = input(false);
  readonly closed = output<void>();
  readonly submitted = output<{ layoutCode: string; capacity: number; reactivation: boolean }>();
  readonly catalogueCreated = output<LayoutType>();

  private readonly catalogue = inject(CatalogueService);
  private readonly toast = inject(ToastService);

  readonly selectedSlug = signal('');
  readonly capacity = signal<number | null>(null);
  readonly creating = signal(false);
  readonly createName = signal('');
  readonly createDescription = signal('');
  readonly createIcon = signal('');
  readonly error = signal<string | null>(null);
  readonly createBusy = signal(false);
  readonly creationForm = inject(FormBuilder).nonNullable.group({ name: ['', Validators.required], description: [''], icon: [''] });
  readonly availableTypes = computed(() => this.layoutTypes().filter(item => item.is_active || item.slug === this.assignment()?.layout_code).sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)));
  readonly selectedType = computed(() => this.availableTypes().find(item => item.slug === this.selectedSlug()) ?? null);

  constructor() { const destroyRef = inject(DestroyRef); Object.values(this.creationForm.controls).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => clearApiValidationError(control))); }

  ngOnInit(): void { this.initialize(); }

  initialize(): void {
    const assignment = this.assignment();
    this.selectedSlug.set(assignment?.layout_code || this.availableTypes().find(item => !this.activeSlugs().has(item.slug))?.slug || '');
    this.capacity.set(assignment?.capacity ?? null);
    this.error.set(null);
  }

  isSelected(slug: string): boolean { return this.selectedSlug() === slug; }
  isDisabled(type: LayoutType): boolean { return !this.assignment() && this.activeSlugs().has(type.slug); }
  select(slug: string): void {
    const type = this.layoutTypes().find(item => item.slug === slug);
    if (type && !this.isDisabled(type)) { this.selectedSlug.set(slug); this.error.set(null); }
  }

  submit(): void {
    const value = this.capacity();
    if (!this.canManage() || this.busy() || !this.selectedSlug() || value === null || !Number.isInteger(value) || value < 1) {
      this.error.set('Select a layout type and enter a positive whole-number capacity.');
      return;
    }
    this.submitted.emit({ layoutCode: this.selectedSlug(), capacity: value, reactivation: !!this.assignment() && !this.assignment()!.is_active });
  }

  startCreate(): void { if (this.canCatalogueManage()) { this.error.set(null); this.creationForm.reset({ name: '', description: '', icon: '' }); clearApiValidationErrors(this.creationForm); this.creating.set(true); } }
  cancelCreate(): void { if (this.createBusy()) return; this.creating.set(false); this.createName.set(''); this.createDescription.set(''); this.createIcon.set(''); this.error.set(null); }
  setCreateName(value: string): void { this.createName.set(value); this.creationForm.controls.name.setValue(value); }
  setCreateDescription(value: string): void { this.createDescription.set(value); this.creationForm.controls.description.setValue(value); }
  setCreateIcon(value: string): void { this.createIcon.set(value); this.creationForm.controls.icon.setValue(value); }
  createLayout(): void {
    const name = this.createName().trim();
    if (!name || this.createBusy() || !this.canCatalogueManage()) return;
    this.createBusy.set(true);
    this.error.set(null);
    this.catalogue.createLayout({ name, description: this.createDescription().trim(), icon_identifier: this.createIcon() || '' }).subscribe({
      next: layout => { this.createBusy.set(false); this.selectedSlug.set(layout.slug); this.catalogueCreated.emit(layout); this.cancelCreate(); this.toast.success('Layout catalogue entry created'); },
      error: error => { this.createBusy.set(false); const parsed = parseApiValidationError(error); const unmapped = applyApiValidationErrors(this.creationForm, parsed, { title: 'name' }); this.error.set(unmapped.length ? `${parsed.summary ?? parsed.message} ${unmapped.join(' ')}` : parsed.summary ?? parsed.message); },
    });
  }
}
