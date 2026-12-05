import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventCategory, EventTag, EventTaxonomyActivity, EventTaxonomyImpact, EventTaxonomyMutationMeta } from '../../core/events/events.types';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { EventsService } from '../../core/events/events.service';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { eventTaxonomySlug } from '../events/event-taxonomy';

type TaxonomyKind = 'categories' | 'tags';
type TaxonomyItem = EventCategory | EventTag;
type TaxonomyAction = 'deactivate' | 'reactivate' | 'update';

@Component({
  selector: 'app-event-taxonomy-admin-page',
  imports: [CommonModule, RouterLink, CrmDrawerComponent, StateMessageComponent, StatusBadgeComponent, ConfirmationDialogComponent, AuditTimelineComponent],
  templateUrl: './event-taxonomy-admin-page.component.html',
  styleUrl: './event-taxonomy-admin-page.component.css',
})
export class EventTaxonomyAdminPageComponent {
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly access = inject(StaffAccessService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly kind = signal<TaxonomyKind>((this.route.snapshot.data['taxonomyKind'] as TaxonomyKind) || 'categories');
  readonly categories = signal<EventCategory[]>([]);
  readonly tags = signal<EventTag[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly drawerOpen = signal(false);
  readonly name = signal('');
  readonly description = signal('');
  readonly submitted = signal(false);
  readonly busy = signal(false);
  readonly formError = signal<string | null>(null);
  readonly query = signal('');
  readonly status = signal<'all' | 'active' | 'inactive'>('all');
  readonly editingId = signal<number | null>(null);
  readonly originalName = signal('');
  readonly originalSlug = signal('');
  readonly originalDescription = signal('');
  readonly impactById = signal<Record<number, EventTaxonomyImpact>>({});
  readonly confirm = signal<{ item: TaxonomyItem; action: TaxonomyAction; impact: EventTaxonomyImpact } | null>(null);
  readonly confirmReason = signal('');
  readonly activityOpen = signal(false);
  readonly activityTarget = signal('');
  readonly activity = signal<EventTaxonomyActivity[]>([]);
  readonly activityLoading = signal(false);
  readonly activityError = signal<string | null>(null);
  private requestVersion = 0;
  private accessRecoveryPending = false;

  readonly canRead = () => this.access.hasCapability('EVENTS_READ') || this.canManage();
  readonly canManage = () => this.kind() === 'categories'
    ? this.access.hasCapability('EVENTS_CATEGORY_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE')
    : this.access.hasCapability('EVENTS_TAG_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');

  constructor() {
    effect(() => {
      const ready = this.access.status() === 'ready';
      if (!ready || !this.canAccess()) {
        this.accessRecoveryPending = true;
        this.requestVersion += 1;
        this.loading.set(false); this.busy.set(false); this.drawerOpen.set(false); this.confirm.set(null); this.activityOpen.set(false);
        this.categories.set([]); this.tags.set([]); this.impactById.set({});
        this.error.set(ready ? 'You do not have permission to manage this Event classification.' : null);
      } else if (this.accessRecoveryPending) {
        this.accessRecoveryPending = false;
        untracked(() => this.load());
      }
    });
    this.load();
  }

  private canAccess(): boolean { return this.access.hasCapability('EVENTS_READ') || this.canManage(); }

  title(): string { return this.kind() === 'categories' ? 'Event categories' : 'Event tags'; }
  descriptionText(): string { return this.kind() === 'categories' ? 'Manage the primary classifications used by Events and Event Series.' : 'Manage the topics and interests used to classify Events and Event Series.'; }
  drawerTitle(): string { return `${this.editingId() === null ? 'Add' : 'Edit'} ${this.singular()}`; }
  drawerDescription(): string {
    if (this.kind() === 'categories') return this.editingId() === null ? 'Create a category to classify Events and Event Series.' : 'Update the name and description of this category.';
    return this.editingId() === null ? 'Create a tag to describe event topics and interests.' : 'Update the name and description of this tag.';
  }
  items(): readonly TaxonomyItem[] {
    const query = this.query().trim().toLocaleLowerCase();
    const values = this.kind() === 'categories' ? this.categories() : this.tags();
    return [...values].filter(item => (this.status() === 'all' || (this.status() === 'active' ? item.is_active : !item.is_active)) && (!query || `${item.name} ${item.slug} ${'description' in item ? item.description : ''}`.toLocaleLowerCase().includes(query))).sort((left, right) => left.name.localeCompare(right.name) || left.id - right.id);
  }
  singular(): string { return this.kind() === 'categories' ? 'category' : 'tag'; }
  pluralLabel(count = this.items().length): string { return count === 1 ? this.singular() : this.kind() === 'categories' ? 'categories' : 'tags'; }
  slugPreview(): string { return eventTaxonomySlug(this.name(), this.kind() === 'tags' ? 100 : 140); }

  statusTone(active: boolean): StatusBadgeTone { return active ? 'success' : 'muted'; }
  associationCount(item: TaxonomyItem): number { const impact = this.impactById()[item.id]?.impact; return (impact?.event_count ?? 0) + (impact?.series_count ?? 0); }
  eventAssociationCount(item: TaxonomyItem): number { return this.impactById()[item.id]?.impact.event_count ?? 0; }
  seriesAssociationCount(item: TaxonomyItem): number { return this.impactById()[item.id]?.impact.series_count ?? 0; }
  dirty(): boolean { return this.editingId() === null ? !!this.name().trim() || !!this.description().trim() : this.name() !== this.originalName() || this.slugPreview() !== this.originalSlug() || this.description() !== this.originalDescription(); }

  load(): void {
    if (!this.canRead()) {
      this.loading.set(false);
      this.error.set('You do not have permission to view Event classification.');
      return;
    }
    const version = ++this.requestVersion;
    this.loading.set(true);
    this.error.set(null);
    const request = this.kind() === 'categories' ? this.service.listCategories(true) : this.service.listTags(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: values => {
        if (version !== this.requestVersion || !this.canAccess()) return;
        if (this.kind() === 'categories') this.categories.set(values as EventCategory[]);
        else this.tags.set(values as EventTag[]);
        this.loading.set(false);
        this.loadImpacts(values as TaxonomyItem[]);
      },
      error: error => {
        if (version !== this.requestVersion || !this.canAccess()) return;
        this.loading.set(false);
        this.error.set(error?.status === 403 ? 'You do not have access to Event classification.' : 'Event classification could not be loaded.');
      },
    });
  }

  openCreate(): void {
    if (!this.canManage()) return;
    this.name.set('');
    this.description.set('');
    this.submitted.set(false);
    this.formError.set(null);
    this.editingId.set(null);
    this.drawerOpen.set(true);
  }

  openEdit(item: TaxonomyItem): void {
    if (!this.canManage()) return;
    this.editingId.set(item.id);
    this.originalName.set(item.name); this.originalSlug.set(item.slug); this.originalDescription.set('description' in item ? item.description : '');
    this.name.set(item.name); this.description.set('description' in item ? item.description : ''); this.submitted.set(false); this.formError.set(null); this.drawerOpen.set(true);
  }

  closeCreate(): void { if (!this.busy()) this.drawerOpen.set(false); }

  create(): void {
    if (!this.canManage() || this.busy()) return;
    this.submitted.set(true);
    this.formError.set(null);
    const name = this.name().trim();
    const slug = eventTaxonomySlug(name, this.kind() === 'tags' ? 100 : 140);
    if (!name) { this.formError.set(`Enter a ${this.singular()} name.`); return; }
    if (!slug) { this.formError.set(`Enter a ${this.singular()} name containing letters or numbers.`); return; }

    const id = this.editingId();
    if (id !== null) { this.prepareUpdate(id, name, slug); return; }
    this.busy.set(true);
    const version = this.requestVersion;
    const request = this.kind() === 'categories' ? this.service.createCategory({ name, slug, description: this.description().trim() }) : this.service.createTag({ name, slug, description: this.description().trim() });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        if (version !== this.requestVersion || !this.canManage()) { this.busy.set(false); this.drawerOpen.set(false); return; }
        this.busy.set(false);
        this.drawerOpen.set(false);
        this.submitted.set(false);
        this.toast.success(`${this.singularLabel()} created`, `${name} is now available for Event classification.`);
        if (this.kind() === 'categories') this.categories.update(values => [...values, value as EventCategory].sort((a, b) => a.name.localeCompare(b.name)));
        else this.tags.update(values => [...values, value as EventTag].sort((a, b) => a.name.localeCompare(b.name)));
      },
      error: error => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.formError.set(this.validationMessage(error)); },
    });
  }

  requestLifecycle(item: TaxonomyItem): void {
    if (!this.canManage() || this.busy()) return;
    this.loadImpact(item, impact => { this.confirm.set({ item, action: item.is_active ? 'deactivate' : 'reactivate', impact }); this.confirmReason.set(''); });
  }

  openActivity(item: TaxonomyItem): void {
    if (!this.canManage()) return;
    this.activityOpen.set(true); this.activityTarget.set(item.name); this.activity.set([]); this.activityError.set(null); this.activityLoading.set(true);
    const request = this.kind() === 'categories' ? this.service.categoryActivity(item.id) : this.service.tagActivity(item.id);
    const version = this.requestVersion;
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: rows => { if (version !== this.requestVersion || !this.canManage()) return; this.activity.set(rows); this.activityLoading.set(false); }, error: () => { if (version !== this.requestVersion || !this.canManage()) return; this.activityError.set('Activity could not be loaded.'); this.activityLoading.set(false); } });
  }

  impactSummary(): string {
    const impact = this.confirm()?.impact.impact;
    if (!impact) return 'Review the current associations before confirming this change.';
    return `${impact.event_count} Event association${impact.event_count === 1 ? '' : 's'} and ${impact.series_count} Event Series association${impact.series_count === 1 ? '' : 's'} will retain their stored classification. New assignments require an active value.`;
  }

  confirmMutation(): void {
    const state = this.confirm();
    const reason = this.confirmReason().trim();
    if (!state || !reason || !this.canManage() || this.busy()) return;
    this.busy.set(true);
    const meta: EventTaxonomyMutationMeta = { reason, confirm: true, expected_updated_at: state.impact.updated_at, impact_token: state.impact.impact.impact_token };
    const request = state.action === 'deactivate' || state.action === 'reactivate'
      ? (this.kind() === 'categories' ? this.service.categoryLifecycle(state.item.id, state.action, meta) : this.service.tagLifecycle(state.item.id, state.action, meta))
      : this.updateRequest(state.item.id, meta);
    const version = this.requestVersion;
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.canManage()) { this.busy.set(false); this.confirm.set(null); this.drawerOpen.set(false); return; } this.busy.set(false); this.confirm.set(null); this.drawerOpen.set(false); this.replaceItem(value as TaxonomyItem); this.toast.success(state.action === 'update' ? `${this.singularLabel()} updated` : `${this.singularLabel()} ${state.action === 'deactivate' ? 'deactivated' : 'reactivated'}`); this.loadImpacts([value as TaxonomyItem]); }, error: error => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.formError.set(this.validationMessage(error)); } });
  }

  singularLabel(): string { return this.singular().replace(/^./, value => value.toUpperCase()); }

  timeline(): AuditTimelineEvent[] { return this.activity().map(row => ({ id: row.id, event_type: row.action, title: row.action.replaceAll('_', ' ').toLowerCase().replace(/^./, value => value.toUpperCase()), occurred_at: row.occurred_at, actor: row.actor_id ? `Staff ${row.actor_id}` : row.provenance_source === 'migration' ? 'System' : 'Staff', changes: Object.keys(row.changes || {}).map(label => ({ label })), reason: row.metadata['reason_provided'] ? 'Reason recorded' : null })); }

  private loadImpacts(items: readonly TaxonomyItem[]): void {
    if (!this.canManage() || !items.length) return;
    const version = this.requestVersion;
    const requests = Object.fromEntries(items.map(item => [item.id, this.kind() === 'categories' ? this.service.categoryImpact(item.id) : this.service.tagImpact(item.id)]));
    forkJoin(requests).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { if (version === this.requestVersion && this.canManage()) this.impactById.update(current => ({ ...current, ...(result as Record<string, EventTaxonomyImpact>) })); },
      error: () => undefined,
    });
  }

  private loadImpact(item: TaxonomyItem, done: (impact: EventTaxonomyImpact) => void): void {
    this.busy.set(true);
    const request = this.kind() === 'categories' ? this.service.categoryImpact(item.id) : this.service.tagImpact(item.id);
    const version = this.requestVersion;
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: impact => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.impactById.update(current => ({ ...current, [item.id]: impact })); done(impact); }, error: error => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.formError.set(this.validationMessage(error)); } });
  }

  private prepareUpdate(id: number, name: string, slug: string): void {
    const item = this.items().find(value => value.id === id);
    if (!item) return;
    this.loadImpact(item, impact => {
      const changedName = name !== this.originalName();
      if (changedName && this.associationCount(item) > 0) { this.confirm.set({ item, action: 'update', impact }); this.confirmReason.set(''); return; }
      this.busy.set(true); const version = this.requestVersion; this.sendUpdate(id, name, slug, { expected_updated_at: impact.updated_at }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.drawerOpen.set(false); this.replaceItem(value as TaxonomyItem); this.toast.success(`${this.singularLabel()} updated`); }, error: error => { if (version !== this.requestVersion || !this.canManage()) return; this.busy.set(false); this.formError.set(this.validationMessage(error)); } });
    });
  }

  private updateRequest(id: number, meta: EventTaxonomyMutationMeta): Observable<EventCategory | EventTag> { return this.sendUpdate(id, this.name().trim(), this.slugPreview(), meta); }
  private sendUpdate(id: number, name: string, slug: string, meta: EventTaxonomyMutationMeta): Observable<EventCategory | EventTag> { return this.kind() === 'categories' ? this.service.updateCategory(id, { name, slug, description: this.description().trim() }, meta) : this.service.updateTag(id, { name, slug, description: this.description().trim() }, meta); }
  private replaceItem(item: TaxonomyItem): void { if (this.kind() === 'categories') this.categories.update(values => [...values.filter(value => value.id !== item.id), item as EventCategory]); else this.tags.update(values => [...values.filter(value => value.id !== item.id), item as EventTag]); }

  private validationMessage(error: { error?: unknown }): string {
    const body = error?.error;
    if (body && typeof body === 'object') {
      const values = Object.values(body as Record<string, unknown>).flatMap(value => Array.isArray(value) ? value : [value]).filter(value => typeof value === 'string');
      if (values.length) return values.join(' ');
    }
    return `The ${this.singular()} could not be created. Check the name and try again.`;
  }
}
