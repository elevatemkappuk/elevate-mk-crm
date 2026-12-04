import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';

import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { LayoutType } from '../../core/catalogue/catalogue.types';
import { VenueLayoutCapacity, VenueSpaceLayoutCapacity } from '../../core/venues/venue.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { LayoutIllustrationComponent } from '../../shared/ui/layout-illustration.component';
import { ToastService } from '../../shared/ui/toast.service';

type LayoutAssignment = VenueLayoutCapacity | VenueSpaceLayoutCapacity;

@Component({
  selector: 'app-layout-assignment-drawer',
  imports: [CommonModule, CrmDrawerComponent, LayoutIllustrationComponent],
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
  readonly availableTypes = computed(() => this.layoutTypes().filter(item => item.is_active || item.slug === this.assignment()?.layout_code).sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)));
  readonly selectedType = computed(() => this.availableTypes().find(item => item.slug === this.selectedSlug()) ?? null);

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

  startCreate(): void { if (this.canCatalogueManage()) { this.error.set(null); this.creating.set(true); } }
  cancelCreate(): void { if (this.createBusy()) return; this.creating.set(false); this.createName.set(''); this.createDescription.set(''); this.createIcon.set(''); this.error.set(null); }
  createLayout(): void {
    const name = this.createName().trim();
    if (!name || this.createBusy() || !this.canCatalogueManage()) return;
    this.createBusy.set(true);
    this.error.set(null);
    this.catalogue.createLayout({ name, description: this.createDescription().trim(), icon_identifier: this.createIcon() || '' }).subscribe({
      next: layout => { this.createBusy.set(false); this.selectedSlug.set(layout.slug); this.catalogueCreated.emit(layout); this.cancelCreate(); this.toast.success('Layout catalogue entry created'); },
      error: error => { this.createBusy.set(false); this.error.set(this.validationMessage(error)); },
    });
  }

  private validationMessage(error: { error?: unknown }): string {
    const body = error?.error;
    if (body && typeof body === 'object') {
      const values = Object.values(body as Record<string, unknown>).flatMap(value => Array.isArray(value) ? value : [value]).filter(value => typeof value === 'string');
      if (values.length) return values.join(' ');
    }
    return 'The layout catalogue entry could not be created.';
  }
}
