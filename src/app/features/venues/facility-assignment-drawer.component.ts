import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { FacilityCategory, FacilityDefinition } from '../../core/catalogue/catalogue.types';
import { VenueFacility, VenueSpaceFacility } from '../../core/venues/venue.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ToastService } from '../../shared/ui/toast.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors } from '../../core/http/api-validation';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';

type FacilityAssignment = VenueFacility | VenueSpaceFacility;
export interface FacilityAssignmentImpactReview {
  removed_assignment_count: number;
}

@Component({
  selector: 'app-facility-assignment-drawer',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, FieldErrorComponent],
  templateUrl: './facility-assignment-drawer.component.html',
  styleUrl: './facility-assignment-drawer.component.css',
})
export class FacilityAssignmentDrawerComponent {
  readonly assignments = input<readonly FacilityAssignment[]>([]);
  readonly facilities = input<readonly FacilityDefinition[]>([]);
  readonly categories = input<readonly FacilityCategory[]>([]);
  readonly canManage = input(false);
  readonly canCatalogueManage = input(false);
  readonly owner = input<'venue' | 'space'>('venue');
  readonly impactReview = input<FacilityAssignmentImpactReview | null>(null);
  readonly impactReviewReason = input('');
  readonly impactReviewError = input<string | null>(null);
  readonly assignmentPhase = input<'preparing' | 'adding' | 'restoring' | null>(null);
  readonly busy = input(false);
  readonly closed = output<void>();
  readonly submitted = output<readonly number[]>();
  readonly catalogueCreated = output<FacilityDefinition>();
  readonly impactReviewReasonChanged = output<string>();
  readonly impactReviewConfirmed = output<void>();
  readonly impactReviewCancelled = output<void>();

  private readonly catalogue = inject(CatalogueService);
  private readonly toast = inject(ToastService);
  readonly search = signal('');
  readonly selected = signal<ReadonlySet<number>>(new Set());
  readonly creating = signal(false);
  readonly createName = signal('');
  readonly createDescription = signal('');
  readonly createCategory = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly createBusy = signal(false);
  readonly creationForm = inject(FormBuilder).nonNullable.group({ name: ['', Validators.required], description: [''], category: [''] });

  readonly activeAssignedIds = computed(() => new Set(this.assignments().filter(item => item.is_active).map(item => item.facility)));
  readonly removedIds = computed(() => new Set(this.assignments().filter(item => !item.is_active).map(item => item.facility)));
  readonly selectedCount = computed(() => this.selected().size);
  readonly orderedCategories = computed(() => [...this.categories()].sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)));
  readonly visibleFacilities = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.facilities().filter(item => {
      if (this.activeAssignedIds().has(item.id)) return false;
      if (!item.is_active && !this.removedIds().has(item.id)) return false;
      return !query || `${item.name} ${item.description}`.toLowerCase().includes(query);
    }).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  });

  constructor() { const destroyRef = inject(DestroyRef); Object.values(this.creationForm.controls).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => clearApiValidationError(control))); }

  categoryFacilities(categoryId: string | null): FacilityDefinition[] {
    return this.visibleFacilities().filter(item => item.category_public_id === categoryId);
  }

  categoryName(categoryId: string | null): string {
    return this.categories().find(category => category.public_id === categoryId)?.name ?? 'Uncategorized';
  }

  isSelected(id: number): boolean { return this.selected().has(id); }
  clearSearch(): void { this.search.set(''); }
  clearSelection(): void { this.selected.set(new Set()); this.error.set(null); }
  submitLabel(): string { const count = this.selectedCount(); return count === 0 ? 'Add facilities' : count === 1 ? 'Add 1 facility' : `Add ${count} facilities`; }
  noResultsMessage(): string { return this.search().trim() ? 'No facilities match your search.' : 'No eligible facilities are available. Active facilities in inactive categories remain available.'; }

  toggle(id: number): void {
    const facility = this.facilities().find(item => item.id === id);
    if (!facility?.is_active || this.activeAssignedIds().has(id)) return;
    const next = new Set(this.selected());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selected.set(next);
    this.error.set(null);
  }

  submit(): void {
    if (!this.canManage() || this.busy() || !this.selectedCount()) return;
    this.submitted.emit([...this.selected()]);
  }

  startCreate(): void {
    if (!this.canCatalogueManage()) return;
    this.error.set(null);
    this.creationForm.reset({ name: '', description: '', category: '' });
    clearApiValidationErrors(this.creationForm);
    this.creating.set(true);
  }

  cancelCreate(): void {
    if (this.createBusy()) return;
    this.creating.set(false);
    this.createName.set('');
    this.createDescription.set('');
    this.createCategory.set(null);
    this.error.set(null);
  }
  setCreateName(value: string): void { this.createName.set(value); this.creationForm.controls.name.setValue(value); }
  setCreateDescription(value: string): void { this.createDescription.set(value); this.creationForm.controls.description.setValue(value); }
  setCreateCategory(value: string | null): void { this.createCategory.set(value); this.creationForm.controls.category.setValue(value ?? ''); }

  createFacility(): void {
    const name = this.createName().trim();
    if (!name || this.createBusy() || !this.canCatalogueManage()) return;
    this.createBusy.set(true);
    this.error.set(null);
    this.catalogue.createFacility({ name, category: this.createCategory(), description: this.createDescription().trim() })
      .subscribe({
        next: facility => {
          this.createBusy.set(false);
          this.selected.update(values => new Set(values).add(facility.id));
          this.catalogueCreated.emit(facility);
          this.cancelCreate();
          this.toast.success('Facility catalogue entry created');
        },
        error: error => {
          this.createBusy.set(false);
          const parsed = parseApiValidationError(error);
          const unmapped = applyApiValidationErrors(this.creationForm, parsed, { title: 'name' });
          this.error.set(unmapped.length ? `${parsed.summary ?? parsed.message} ${unmapped.join(' ')}` : parsed.summary ?? parsed.message);
        },
      });
  }

}
