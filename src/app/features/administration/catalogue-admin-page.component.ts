import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { CatalogueActivity, CatalogueImpact, FacilityCategory, FacilityDefinition, LayoutType } from '../../core/catalogue/catalogue.types';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { LayoutIllustrationComponent } from '../../shared/ui/layout-illustration.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';

type RecordItem = FacilityCategory | FacilityDefinition | LayoutType;
type Kind = 'facilities' | 'categories' | 'layouts' | 'activity';
type FormKind = 'facility' | 'category' | 'layout';
type ConfirmState = { kind: FormKind; record: RecordItem; recordId: string | number; action: 'deactivate' | 'reactivate' | 'rename'; impact: CatalogueImpact | null; expectedUpdatedAt: string };

@Component({
  selector: 'app-catalogue-admin-page',
  imports: [CommonModule, RouterLink, ReactiveFormsModule, CrmDrawerComponent, ConfirmationDialogComponent, StatusBadgeComponent, LayoutIllustrationComponent, AuditTimelineComponent, FieldErrorComponent],
  templateUrl: './catalogue-admin-page.component.html',
  styleUrl: './catalogue-admin-page.component.css',
})
export class CatalogueAdminPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CatalogueService);
  private readonly access = inject(StaffAccessService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly kind = (this.route.snapshot.data['catalogueKind'] as Kind) || 'facilities';
  readonly query = signal(''); readonly status = signal('all'); readonly selectedCategory = signal('');
  readonly loading = signal(false); readonly error = signal<string | null>(null); readonly formError = signal<string | null>(null);
  readonly items = signal<RecordItem[]>([]); readonly categories = signal<FacilityCategory[]>([]); readonly activity = signal<CatalogueActivity[]>([]);
  readonly drawerOpen = signal(false); readonly formKind = signal<FormKind>('facility'); readonly editingId = signal<string | number | null>(null);
  readonly originalName = signal(''); readonly originalDescription = signal(''); readonly originalCategory = signal<string | null>(null); readonly originalIcon = signal<string | null>(null);
  readonly name = signal(''); readonly description = signal(''); readonly category = signal<string | null>(null); readonly icon = signal<string | null>(null);
  readonly submitted = signal(false); readonly busy = signal(false); readonly confirm = signal<ConfirmState | null>(null); readonly confirmReason = signal(''); readonly activityLoading = signal(false);
  readonly draggedId = signal<string | null>(null);
  readonly activityDrawerOpen = signal(false); readonly activityTarget = signal(''); readonly recordActivity = signal<CatalogueActivity[]>([]); readonly recordActivityLoading = signal(false);
  readonly form = inject(FormBuilder).group({ name: ['', Validators.required], description: [''], category: [null as string | null], icon: [null as string | null] });
  readonly icons = ['theatre', 'classroom', 'banquet', 'cabaret', 'boardroom', 'u_shape', 'hollow_square', 'standing_reception', 'exhibition'] as const;
  private requestVersion = 0;
  private recordActivityVersion = 0;

  constructor() {
    Object.values(this.form.controls).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => clearApiValidationError(control)));
    effect(() => { if (!this.canManageCurrent()) { this.requestVersion += 1; this.recordActivityVersion += 1; this.busy.set(false); this.loading.set(false); this.activityLoading.set(false); this.recordActivityLoading.set(false); this.items.set([]); this.categories.set([]); this.activity.set([]); this.recordActivity.set([]); this.drawerOpen.set(false); this.activityDrawerOpen.set(false); this.confirm.set(null); } });
    this.load();
  }

  title(): string { return this.kind === 'facilities' ? 'Facilities' : this.kind === 'categories' ? 'Facility categories' : this.kind === 'layouts' ? 'Layout types' : 'Catalogue activity'; }
  recordNoun(singular = false): string {
    if (this.kind === 'facilities') return singular ? 'facility' : 'facilities';
    if (this.kind === 'categories') return singular ? 'category' : 'categories';
    if (this.kind === 'layouts') return singular ? 'layout type' : 'layout types';
    return singular ? 'activity record' : 'activity records';
  }
  recordCountLabel(): string { const count = this.items().length; return `${count} ${this.recordNoun(count === 1)}`; }
  emptyResultsLabel(): string { return `No ${this.recordNoun()} found`; }
  descriptionText(): string { return this.kind === 'facilities' ? 'Manage reusable facilities available to Venues and Spaces.' : this.kind === 'categories' ? 'Organize facilities into clear, reusable categories.' : this.kind === 'layouts' ? 'Manage seating arrangements available to Venue and Space teams.' : 'Review safe, read-only activity for catalogue changes.'; }
  canFacilities(): boolean { return this.access.hasCapability('EVENTS_FACILITY_CATALOGUE_MANAGE'); }
  canLayouts(): boolean { return this.access.hasCapability('EVENTS_LAYOUT_CATALOGUE_MANAGE'); }
  canManageCurrent(): boolean { return this.kind === 'layouts' ? this.canLayouts() : this.kind === 'activity' ? this.canFacilities() && this.canLayouts() : this.canFacilities(); }
  statusTone(active: boolean): StatusBadgeTone { return active ? 'success' : 'muted'; }
  categoryName(id: string | null): string { return this.categories().find(category => category.public_id === id)?.name ?? 'Uncategorized'; }
  displayCategory(item: RecordItem): string { return this.kind === 'facilities' ? this.categoryName((item as FacilityDefinition).category_public_id) : ''; }
  layoutIcon(item: RecordItem): string | null { return 'icon_identifier' in item ? item.icon_identifier : null; }
  idOf(item: RecordItem): string { return 'public_id' in item ? item.public_id : String(item.id); }
  activityEntity(): 'FacilityCategory' | 'FacilityDefinition' | 'LayoutType' | 'EventsCatalogue' { return this.kind === 'categories' ? 'FacilityCategory' : this.kind === 'facilities' ? 'FacilityDefinition' : this.kind === 'layouts' ? 'LayoutType' : 'EventsCatalogue'; }

  load(): void {
    if (!this.canManageCurrent()) return;
    this.loading.set(true); this.error.set(null); const version = ++this.requestVersion;
    if (this.kind === 'activity') { this.loadActivity(version); return; }
    if (this.kind === 'categories') this.service.categories(this.filters()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => this.completeLoad(rows, version), error: error => this.failLoad(error, version) });
    if (this.kind === 'facilities') { this.service.categories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => { if (this.isCurrent(version)) this.categories.set(rows); }, error: () => { if (this.isCurrent(version)) this.categories.set([]); } }); this.service.facilities(this.filters()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => this.completeLoad(rows, version), error: error => this.failLoad(error, version) }); }
    if (this.kind === 'layouts') this.service.layouts(this.filters()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => this.completeLoad(rows, version), error: error => this.failLoad(error, version) });
  }
  private filters(): { q?: string; active?: string; category?: string } { const filters: { q?: string; active?: string; category?: string } = {}; if (this.query().trim()) filters.q = this.query().trim(); if (this.status() !== 'all') filters.active = this.status(); if (this.selectedCategory()) filters.category = this.selectedCategory(); return filters; }
  private isCurrent(version: number): boolean { return version === this.requestVersion && this.canManageCurrent(); }
  private completeLoad(rows: RecordItem[], version: number): void { if (!this.isCurrent(version)) return; this.items.set(rows); this.loading.set(false); }
  private failLoad(error: { status?: number }, version: number): void { if (!this.isCurrent(version)) return; this.loading.set(false); this.error.set(error.status === 403 ? 'You do not have access to this catalogue.' : 'The catalogue could not be loaded.'); }
  private loadActivity(version: number): void { this.activityLoading.set(true); this.service.activity(this.activityEntity(), 'events.0009_catalogue_foundation').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => { if (!this.isCurrent(version)) return; this.activity.set(rows); this.activityLoading.set(false); this.loading.set(false); }, error: error => { if (!this.isCurrent(version)) return; this.activityLoading.set(false); this.failLoad(error, version); } }); }
  applyFilters(): void { this.load(); }
  clearSearch(): void { this.query.set(''); this.applyFilters(); }
  openCreate(): void { if (!this.canManageCurrent()) return; this.formKind.set(this.kind === 'categories' ? 'category' : this.kind === 'layouts' ? 'layout' : 'facility'); this.editingId.set(null); this.originalName.set(''); this.originalDescription.set(''); this.originalCategory.set(null); this.originalIcon.set(null); this.setFormValues('', '', null, null); this.formError.set(null); this.submitted.set(false); this.drawerOpen.set(true); }
  openEdit(item: RecordItem): void { if (!this.canManageCurrent()) return; this.formKind.set(this.kind === 'categories' ? 'category' : this.kind === 'layouts' ? 'layout' : 'facility'); this.editingId.set(this.idOf(item)); this.originalName.set(item.name); this.originalDescription.set(item.description || ''); this.originalCategory.set('category_public_id' in item ? item.category_public_id : null); this.originalIcon.set('icon_identifier' in item ? item.icon_identifier : null); this.setFormValues(item.name, item.description || '', 'category_public_id' in item ? item.category_public_id : null, 'icon_identifier' in item ? item.icon_identifier : null); this.formError.set(null); this.submitted.set(false); this.drawerOpen.set(true); }
  closeDrawer(): void { if (!this.busy()) this.drawerOpen.set(false); }
  dirty(): boolean { return this.drawerOpen() && (this.name() !== this.originalName() || this.description() !== this.originalDescription() || this.category() !== this.originalCategory() || this.icon() !== this.originalIcon()); }
  canSubmit(): boolean {
    if (this.busy() || !this.canManageCurrent() || this.form.pending || this.form.invalid) return false;
    return this.editingId() === null || this.dirty();
  }
  formKindLabel(): string { return this.formKind() === 'facility' ? 'Facility' : this.formKind() === 'category' ? 'Category' : 'Layout type'; }
  drawerTitle(): string { return `${this.editingId() === null ? 'Add' : 'Edit'} ${this.formKindLabel().toLowerCase()}`; }
  drawerDescription(): string {
    if (this.formKind() === 'facility') return this.editingId() === null ? 'Create a facility to make it available for Venues and Spaces.' : 'Update the name, category and description of this facility.';
    return this.editingId() === null ? `Create a ${this.formKindLabel().toLowerCase()} for the CRM catalogue.` : `Update this ${this.formKindLabel().toLowerCase()} catalogue entry.`;
  }
  setName(value: string): void { this.name.set(value); this.form.controls.name.setValue(value, { emitEvent: true }); }
  setDescription(value: string): void { this.description.set(value); this.form.controls.description.setValue(value, { emitEvent: true }); }
  setCategory(value: string | null): void { this.category.set(value); this.form.controls.category.setValue(value, { emitEvent: true }); }
  setIcon(value: string | null): void { this.icon.set(value); this.form.controls.icon.setValue(value, { emitEvent: true }); }
  private setFormValues(name: string, description: string, category: string | null, icon: string | null): void { this.form.reset({ name, description, category, icon }, { emitEvent: false }); clearApiValidationErrors(this.form); this.name.set(name); this.description.set(description); this.category.set(category); this.icon.set(icon); }
  save(): void {
    if (!this.canManageCurrent() || this.busy()) return;
    this.submitted.set(true); this.form.markAllAsTouched(); this.formError.set(null); const trimmedName = this.name().trim(); if (!trimmedName) { this.formError.set('Enter a name.'); return; }
    const id = this.editingId();
    if (id !== null && trimmedName !== this.originalName()) { this.requestRenameImpact(id); return; }
    this.busy.set(true); let request: Observable<unknown>;
    const unchangedInactiveCategory = id !== null && this.originalCategory() === this.category() && !!this.category() && !this.categories().find(item => item.public_id === this.category())?.is_active;
    if (this.formKind() === 'facility') request = id === null ? this.service.createFacility({ name: trimmedName, category: this.category(), description: this.description().trim() }) : this.service.updateFacility(Number(id), { name: trimmedName, ...(unchangedInactiveCategory ? {} : { category: this.category() }), description: this.description().trim() });
    else if (this.formKind() === 'category') request = id === null ? this.service.createCategory({ name: trimmedName, description: this.description().trim() }) : this.service.updateCategory(String(id), { name: trimmedName, description: this.description().trim() });
    else request = id === null ? this.service.createLayout({ name: trimmedName, description: this.description().trim(), icon_identifier: this.icon() || '' }) : this.service.updateLayout(String(id), { name: trimmedName, description: this.description().trim(), icon_identifier: this.icon() || '' });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.drawerOpen.set(false); this.toast.success(id === null ? `${this.formKindLabel()} created` : `${this.formKindLabel()} updated`); this.load(); }, error: (error: unknown) => { this.busy.set(false); this.showValidationError(error); } });
  }
  private requestRenameImpact(id: string | number): void { const kind = this.formKind() === 'category' ? 'category' : this.formKind() === 'layout' ? 'layout' : 'facility'; this.busy.set(true); const version = ++this.requestVersion; this.service.impact(kind, id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: impact => { if (!this.isCurrent(version)) return; this.busy.set(false); const record = this.items().find(item => this.idOf(item) === String(id)); if (record) { this.confirm.set({ kind: this.formKind(), record, recordId: id, action: 'rename', impact, expectedUpdatedAt: impact.updated_at }); this.confirmReason.set(''); } else this.formError.set('The record changed. Refresh and try again.'); }, error: error => { if (!this.isCurrent(version)) return; this.busy.set(false); this.showValidationError(error); } }); }
  private showValidationError(error: unknown): void { const parsed = parseApiValidationError(error); const unmapped = applyApiValidationErrors(this.form, parsed, { title: 'name', label: 'name' }); this.formError.set(unmapped.length ? `${parsed.summary ?? parsed.message} ${unmapped.join(' ')}` : parsed.summary ?? (Object.keys(parsed.fields).length ? 'Review the highlighted fields and try again.' : parsed.message)); }
  requestLifecycle(item: RecordItem): void { if (!this.canManageCurrent() || this.busy()) return; const kind = this.kind === 'categories' ? 'category' : this.kind === 'layouts' ? 'layout' : 'facility'; const version = ++this.requestVersion; this.busy.set(true); this.service.impact(kind, this.idOf(item)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: impact => { if (!this.isCurrent(version)) return; this.busy.set(false); this.confirm.set({ kind, record: item, recordId: this.idOf(item), action: item.is_active ? 'deactivate' : 'reactivate', impact, expectedUpdatedAt: impact.updated_at }); this.confirmReason.set(''); }, error: error => { if (!this.isCurrent(version)) return; this.busy.set(false); this.showValidationError(error); } }); }
  impactSummary(): string { const impact = this.confirm()?.impact?.impact ?? {}; const counts = Object.entries(impact).filter(([key, value]) => key.endsWith('_count') && typeof value === 'number' && value > 0).map(([key, value]) => `${value} ${key.replace(/_count$/, '').replaceAll('_', ' ')}`); return counts.length ? `Existing assignments remain preserved. ${counts.join(', ')} may be affected.` : 'Existing assignments remain preserved. Inactive entries cannot receive new assignments.'; }
  confirmLifecycle(): void { const state = this.confirm(); if (!state || !this.canManageCurrent() || !this.confirmReason().trim()) return; this.busy.set(true); const rawImpact = state.impact?.impact ?? {}; const token = typeof rawImpact['impact_token'] === 'string' ? rawImpact['impact_token'] : undefined; const meta = { reason: this.confirmReason().trim(), confirm: true, expected_updated_at: state.expectedUpdatedAt, ...(token ? { impact_token: token } : {}) }; let request: Observable<unknown>; if (state.action === 'rename') { if (state.kind === 'facility') request = this.service.updateFacility(Number(state.recordId), { name: this.name().trim(), category: this.category(), description: this.description().trim() }, meta); else if (state.kind === 'category') request = this.service.updateCategory(String(state.recordId), { name: this.name().trim(), description: this.description().trim() }, meta); else request = this.service.updateLayout(String(state.recordId), { name: this.name().trim(), description: this.description().trim(), icon_identifier: this.icon() || '' }, meta); } else request = this.service.lifecycle(state.kind, state.recordId, state.action, meta); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.confirm.set(null); this.drawerOpen.set(false); this.toast.success(state.action === 'deactivate' ? `${this.formKindLabel()} deactivated` : state.action === 'reactivate' ? `${this.formKindLabel()} reactivated` : `${this.formKindLabel()} renamed`); this.load(); }, error: error => { this.busy.set(false); this.showValidationError(error); } }); }
  reorder(event: DragEvent, target: RecordItem): void { event.preventDefault(); if (this.busy()) return; const source = this.draggedId(); if (!source || source === this.idOf(target) || (this.kind !== 'categories' && this.kind !== 'layouts')) return; const current = [...this.items()]; const from = current.findIndex(row => this.idOf(row) === source); const to = current.findIndex(row => this.idOf(row) === this.idOf(target)); if (from < 0 || to < 0) return; const [moved] = current.splice(from, 1); current.splice(to, 0, moved); this.items.set(current); const endpoint = this.kind === 'categories' ? 'categories' : 'layout-types'; this.busy.set(true); this.service.reorder(endpoint, current.map(row => this.idOf(row))).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.toast.success('Order updated'); this.load(); }, error: error => { this.busy.set(false); this.showValidationError(error); this.load(); } }); }
  timeline(): AuditTimelineEvent[] { return this.activity().map(event => ({ id: event.id, event_type: event.action, title: this.activityLabel(event.action), occurred_at: event.occurred_at, actor: event.actor_id ? `Staff ${event.actor_id}` : event.provenance_source?.toLowerCase() === 'migration' ? 'System' : 'Staff', reason: event.metadata['reason'] ? String(event.metadata['reason']) : event.metadata['reason_provided'] ? 'Reason recorded' : null, changes: Object.keys(event.changes || {}).map(label => ({ label })) })); }
  activityLabel(action: string): string { const labels: Record<string, string> = { CATALOGUE_CREATED: 'Catalogue entry created', CATALOGUE_UPDATED: 'Catalogue entry updated', CATALOGUE_DEACTIVATED: 'Catalogue entry deactivated', CATALOGUE_REACTIVATED: 'Catalogue entry reactivated', CATALOGUE_ORDERED: 'Catalogue order updated' }; return labels[action] ?? 'Catalogue activity'; }
  openActivity(item: RecordItem): void { if (!this.canManageCurrent()) return; const version = ++this.recordActivityVersion; this.activityTarget.set(item.name); this.recordActivity.set([]); this.recordActivityLoading.set(true); const entity = this.kind === 'categories' ? 'FacilityCategory' : this.kind === 'layouts' ? 'LayoutType' : 'FacilityDefinition'; this.service.activity(entity, this.idOf(item)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => { if (version === this.recordActivityVersion && this.canManageCurrent()) this.recordActivity.set(rows); if (version === this.recordActivityVersion) this.recordActivityLoading.set(false); }, error: () => { if (version === this.recordActivityVersion) this.recordActivityLoading.set(false); } }); this.activityDrawerOpen.set(true); }
  recordTimeline(): AuditTimelineEvent[] { return this.recordActivity().map(event => ({ id: event.id, event_type: event.action, title: this.activityLabel(event.action), occurred_at: event.occurred_at, actor: event.actor_id ? `Staff ${event.actor_id}` : 'System', changes: Object.keys(event.changes || {}).map(label => ({ label })) })); }
}
