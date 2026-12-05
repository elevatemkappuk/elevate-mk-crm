import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, Injector, input, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CatalogueService } from '../../core/catalogue/catalogue.service';
import { FacilityCategory, FacilityDefinition as CatalogueFacility, LayoutType } from '../../core/catalogue/catalogue.types';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { VenueService } from '../../core/venues/venue.service';
import { FacilityDefinition, LifecycleState, VenueContact, VenueFacility, VenueHireRate, VenueLayoutCapacity, VenuePhoto, VenueSpaceFacility, VenueSpaceHireRate, VenueSpaceLayoutCapacity } from '../../core/venues/venue.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { RouterLink } from '@angular/router';
import { FacilityAssignmentDrawerComponent } from './facility-assignment-drawer.component';
import { LayoutAssignmentDrawerComponent } from './layout-assignment-drawer.component';
import { HireRate, HireRateDraft, HireRateWriteDrawerComponent } from './hire-rate-write-drawer.component';
import { VenueContactDraft, VenueContactWriteDrawerComponent } from './venue-contact-write-drawer.component';
import { VenuePhotoDraft, VenuePhotoWriteDrawerComponent, VenuePhotoWriteMode } from './venue-photo-write-drawer.component';
import { EventMediaActionsComponent } from '../events/event-media-actions.component';

type Layout = VenueLayoutCapacity | VenueSpaceLayoutCapacity;
type FacilityAssignment = VenueFacility | VenueSpaceFacility;
type Rate = VenueHireRate | VenueSpaceHireRate;
type OperationsTab = 'facilities' | 'rates' | 'photos' | 'contacts';
type ConfirmAction =
  | { kind: 'layout'; id: number; label: string }
  | { kind: 'layout-reactivate'; id: number; label: string }
  | { kind: 'facility'; id: number; label: string; active?: boolean }
  | { kind: 'definition'; id: number; label: string; active: boolean }
  | { kind: 'rate'; id: number; label: string; active: boolean }
  | { kind: 'contact'; id: number; label: string; active: boolean }
  | { kind: 'photo'; id: number; label: string; active: boolean };

@Component({
  selector: 'app-venue-operations-editor',
  imports: [CommonModule, FormsModule, RouterLink, ConfirmationDialogComponent, CrmDrawerComponent, StatusBadgeComponent, FacilityAssignmentDrawerComponent, LayoutAssignmentDrawerComponent, HireRateWriteDrawerComponent, VenueContactWriteDrawerComponent, VenuePhotoWriteDrawerComponent, EventMediaActionsComponent],
  templateUrl: './venue-operations-editor.component.html',
  styleUrl: './venue-operations-editor.component.css',
})
export class VenueOperationsEditorComponent implements OnInit, OnDestroy {
  readonly venueId = input.required<number>();
  readonly spaceId = input<number | null>(null);
  readonly venueLifecycleState = input<LifecycleState>('ACTIVE');
  readonly spaceLifecycleState = input<LifecycleState | null>(null);
  readonly activeTab = input<OperationsTab>('facilities');
  readonly access = inject(StaffAccessService);
  private readonly service = inject(VenueService);
  private readonly catalogue = inject(CatalogueService);
  private readonly media = inject(ProtectedMediaService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly loadedVenueState = signal<LifecycleState | null>(null);
  private readonly loadedSpaceState = signal<LifecycleState | null>(null);

  readonly layouts = signal<Layout[]>([]);
  readonly facilities = signal<FacilityAssignment[]>([]);
  readonly catalogueFacilities = signal<CatalogueFacility[]>([]);
  readonly facilityCategories = signal<FacilityCategory[]>([]);
  readonly layoutTypes = signal<LayoutType[]>([]);
  readonly showRemovedFacilities = signal(false);
  readonly showRemovedLayouts = signal(false);
  readonly definitions = signal<FacilityDefinition[]>([]);
  readonly rates = signal<Rate[]>([]);
  readonly contacts = signal<VenueContact[]>([]);
  readonly photos = signal<VenuePhoto[]>([]);
  readonly showRemovedPhotos = signal(false);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  readonly photoBusy = signal(false);
  readonly reorderBusy = signal(false);
  readonly layoutCode = signal('');
  readonly layoutCapacity = signal<number | null>(null);
  readonly editingLayoutId = signal<number | null>(null);
  readonly layoutDrawerOpen = signal(false);
  readonly facilitySearch = signal('');
  readonly selectedFacility = signal<number | null>(null);
  readonly facilityNotes = signal('');
  readonly editingFacilityId = signal<number | null>(null);
  readonly facilityDrawerOpen = signal(false);
  readonly facilitySelectionOpen = signal(false);
  readonly catalogueDrawerOpen = signal(false);
  readonly editingFacilityNotes = signal('');
  readonly definitionName = signal('');
  readonly definitionSlug = signal('');
  readonly definitionCategory = signal('');
  readonly definitionDescription = signal('');
  readonly editingDefinitionId = signal<number | null>(null);
  readonly rateName = signal('');
  readonly rateAmount = signal<string | null>(null);
  readonly rateCurrency = signal('GBP');
  readonly rateUnit = signal('SESSION');
  readonly chargingBasis = signal('FIXED');
  readonly rateConditions = signal('');
  readonly editingRateId = signal<number | null>(null);
  readonly rateDrawerOpen = signal(false);
  readonly contactName = signal('');
  readonly contactRole = signal('');
  readonly contactEmail = signal('');
  readonly contactPhone = signal('');
  readonly contactNotes = signal('');
  readonly contactPrimary = signal(false);
  readonly contactActive = signal(true);
  readonly editingContactId = signal<number | null>(null);
  readonly contactDrawerOpen = signal(false);
  readonly editingPhotoId = signal<number | null>(null);
  readonly photoDrawerMode = signal<VenuePhotoWriteMode | null>(null);
  readonly selectedPhotoFile = signal<File | null>(null);
  readonly selectedPhotoPreviewUrl = signal<string | null>(null);
  readonly photoDrawerError = signal<string | null>(null);
  readonly photoTitle = signal('');
  readonly photoCaption = signal('');
  readonly photoAltText = signal('');
  readonly confirmAction = signal<ConfirmAction | null>(null);
  readonly confirmBusy = signal(false);
  readonly photoSources = signal<Record<string, string>>({});
  readonly bulkFacilityIds = signal<readonly number[]>([]);
  readonly bulkFacilityImpact = signal<{ requested_count: number; existing_active_count: number; removed_assignment_count: number; new_assignment_count: number; impact_token: string } | null>(null);
  readonly bulkFacilityReason = signal('');
  readonly bulkFacilityError = signal<string | null>(null);
  readonly bulkFacilityPhase = signal<'preparing' | 'adding' | 'restoring' | null>(null);

  private readonly previewControllers = new Map<string, AbortController>();
  private previewGeneration = 0;

  constructor() {}

  ngOnInit(): void {
    effect(() => {
      const ready = this.access.status() === 'ready' && this.canOpsRead();
      if (!ready && (this.layouts().length || this.facilities().length || this.definitions().length || this.rates().length || this.contacts().length || this.photos().length || Object.keys(this.photoSources()).length)) this.clearProtectedState();
      if (!this.access.hasCapability('EVENTS_VENUE_CONTACT_READ') && this.contacts().length) this.contacts.set([]);
      if (!this.canOpsManage()) {
        this.confirmAction.set(null);
        this.photoBusy.set(false);
        this.facilitySelectionOpen.set(false);
        if (this.bulkFacilityPhase() !== null) this.busy.set(false);
        this.bulkFacilityPhase.set(null);
        this.bulkFacilityImpact.set(null);
        this.bulkFacilityIds.set([]);
        this.layoutDrawerOpen.set(false);
        this.facilityDrawerOpen.set(false);
        this.closePhotoDrawer();
      }
      if (!this.canContactManage()) this.contactDrawerOpen.set(false);
    }, { injector: this.injector });
    effect(() => { const id = this.venueId(); this.service.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: venue => this.loadedVenueState.set(venue.lifecycle_state) }); if (this.spaceId() !== null) this.service.spaces(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: spaces => this.loadedSpaceState.set(spaces.find(space => space.id === this.spaceId())?.lifecycle_state || null) }); }, { injector: this.injector });
    if (this.canOpsRead() || this.activeTab() === 'contacts') this.refresh();
  }

  canOpsRead(): boolean { return this.access.hasCapability('EVENTS_READ') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ'); }
  canOpsManage(): boolean { return this.venueLifecycleState() !== 'ARCHIVED' && this.spaceLifecycleState() !== 'ARCHIVED' && this.loadedVenueState() !== null && this.loadedVenueState() !== 'ARCHIVED' && (this.spaceId() === null ? true : this.loadedSpaceState() !== null && this.loadedSpaceState() !== 'ARCHIVED') && this.access.hasCapability('EVENTS_VENUE_MANAGE') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_MANAGE'); }
  canCatalogueManage(): boolean { return this.access.hasCapability('EVENTS_FACILITY_CATALOGUE_MANAGE') || this.access.hasCapability('EVENTS_LAYOUT_CATALOGUE_MANAGE'); }
  canContactManage(): boolean { return this.venueLifecycleState() !== 'ARCHIVED' && this.loadedVenueState() !== null && this.loadedVenueState() !== 'ARCHIVED' && this.access.hasCapability('EVENTS_VENUE_CONTACT_MANAGE'); }
  isSpace(): boolean { return this.spaceId() !== null; }

  refresh(): void {
    if (this.activeTab() === 'contacts' && !this.canOpsRead()) {
      if (!this.isSpace() && this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.service.contacts(this.venueId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.contacts.set(values); } });
      return;
    }
    if (!this.canOpsRead()) { this.clearProtectedState(); return; }
    const id = this.venueId(); const space = this.spaceId(); this.message.set(null);
    this.load(this.service.facilityDefinitions(), values => this.definitions.set(values), 'Facility definitions could not be loaded.');
    this.load(this.catalogue.categories(), values => this.facilityCategories.set(values), 'Facility categories could not be loaded.');
    this.load(this.catalogue.facilities(), values => this.catalogueFacilities.set(values), 'Facility catalogue could not be loaded.');
    this.load(this.catalogue.layouts(), values => this.layoutTypes.set(values), 'Layout catalogue could not be loaded.');
    if (space === null) {
      this.load(this.service.layouts(id, this.showRemovedLayouts()), values => this.layouts.set(values), 'Layouts could not be loaded.');
      this.load(this.service.facilities(id, this.showRemovedFacilities()), values => this.facilities.set(values), 'Facilities could not be loaded.');
      this.load(this.service.rates(id), values => this.rates.set(values), 'Hire rates could not be loaded.');
      if (this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.load(this.service.contacts(id), values => this.contacts.set(values), 'Venue contacts could not be loaded.');
      this.load(this.service.photos(id, this.showRemovedPhotos() ? 'all' : 'active'), values => this.applyPhotoCollection(values), 'Photographs could not be loaded.');
    } else {
      this.load(this.service.spaceLayouts(id, space, this.showRemovedLayouts()), values => this.layouts.set(values), 'Space layouts could not be loaded.');
      this.load(this.service.spaceFacilities(id, space, this.showRemovedFacilities()), values => this.facilities.set(values), 'Facilities could not be loaded.');
      this.load(this.service.spaceRates(id, space), values => this.rates.set(values), 'Space hire rates could not be loaded.');
      this.load(this.service.spacePhotos(id, space, this.showRemovedPhotos() ? 'all' : 'active'), values => this.applyPhotoCollection(values), 'Space photographs could not be loaded.');
    }
  }

  private load<T>(request: Observable<T>, apply: (value: T) => void, error: string): void { request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (this.canOpsRead()) apply(value); }, error: () => { if (this.canOpsRead()) this.message.set(error); } }); }
  filteredDefinitions(): FacilityDefinition[] { const query = this.facilitySearch().trim().toLowerCase(); return this.definitions().filter(item => item.is_active && (!query || `${item.name} ${item.category || ''}`.toLowerCase().includes(query))); }
  definitionLabel(id: number): string { return this.catalogueFacilities().find(item => item.id === id)?.name || this.definitions().find(item => item.id === id)?.name || `Facility #${id}`; }
  layoutLabel(code: string): string { return this.layoutTypes().find(item => item.slug === code)?.name || code; }
  layoutStatusTone(layout: Layout): StatusBadgeTone { return layout.is_active ? 'success' : 'muted'; }
  facilityStatusTone(assignment: FacilityAssignment): StatusBadgeTone { return assignment.is_active ? 'success' : 'muted'; }
  activeLayoutSlugs(): ReadonlySet<string> { return new Set(this.layouts().filter(item => item.is_active).map(item => item.layout_code)); }
  facilityRows(): FacilityAssignment[] { return this.facilities().filter(item => this.showRemovedFacilities() || item.is_active); }
  layoutRows(): Layout[] { return this.layouts().filter(item => this.showRemovedLayouts() || item.is_active); }
  toggleRemovedFacilities(): void { if (!this.canOpsManage()) return; this.showRemovedFacilities.update(value => !value); this.refresh(); }
  toggleRemovedLayouts(): void { if (!this.canOpsManage()) return; this.showRemovedLayouts.update(value => !value); this.refresh(); }

  openFacilitySelection(): void { if (this.canOpsManage()) this.facilitySelectionOpen.set(true); }
  closeFacilitySelection(): void { this.bulkFacilityPhase.set(null); this.bulkFacilityImpact.set(null); this.bulkFacilityIds.set([]); this.bulkFacilityReason.set(''); this.bulkFacilityError.set(null); this.facilitySelectionOpen.set(false); }
  facilityCreated(facility: CatalogueFacility): void { this.catalogueFacilities.update(values => [...values.filter(item => item.id !== facility.id), facility]); }
  submitFacilitySelection(ids: readonly number[]): void {
    if (!this.canOpsManage() || this.busy() || !ids.length) return;
    this.bulkFacilityIds.set(ids);
    this.bulkFacilityReason.set('');
    this.bulkFacilityError.set(null);
    this.bulkFacilityPhase.set('preparing');
    this.busy.set(true);
    this.service.bulkFacilityImpact(this.venueId(), ids, this.spaceId() ?? undefined).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: impact => {
        if (!impact || typeof impact.impact_token !== 'string' || !Number.isFinite(impact.removed_assignment_count)) {
          this.busy.set(false);
          this.bulkFacilityPhase.set(null);
          this.bulkFacilityError.set('The facility assignment preview was invalid. Review the selection and try again.');
          return;
        }
        if (!this.canOpsManage()) { this.busy.set(false); this.bulkFacilityPhase.set(null); return; }
        this.bulkFacilityImpact.set(impact.removed_assignment_count ? impact : null);
        this.busy.set(false);
        if (impact.removed_assignment_count) {
          this.bulkFacilityPhase.set(null);
        } else {
          this.bulkFacilityPhase.set('adding');
          this.submitBulkFacilityAssignment(impact, false);
        }
      },
      error: error => {
        this.busy.set(false);
        this.bulkFacilityPhase.set(null);
        this.bulkFacilityError.set(this.validationMessage(error));
        if (error?.error && typeof error.error === 'object' && 'impact_token' in error.error) {
          this.bulkFacilityImpact.set(null);
          this.bulkFacilityError.set('The facility assignment changed while you were reviewing it. Review the selection and try again.');
        }
      },
    });
  }
  private submitBulkFacilityAssignment(impact: { impact_token: string; removed_assignment_count: number }, reactivate: boolean, reason?: string): void {
    const ids = this.bulkFacilityIds();
    if (!ids.length || !this.canOpsManage() || this.busy()) return;
    this.bulkFacilityPhase.set(reactivate ? 'restoring' : 'adding');
    this.busy.set(true);
    this.service.bulkAssignFacilities(this.venueId(), ids, { spaceId: this.spaceId() ?? undefined, reactivate, ...(reason ? { reason, confirm: true } : {}), impact_token: impact.impact_token }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (!this.canOpsManage()) { this.busy.set(false); this.bulkFacilityPhase.set(null); this.bulkFacilityImpact.set(null); this.bulkFacilityIds.set([]); this.bulkFacilityReason.set(''); this.facilitySelectionOpen.set(false); return; }
        this.busy.set(false); this.bulkFacilityPhase.set(null); this.bulkFacilityImpact.set(null); this.bulkFacilityIds.set([]); this.bulkFacilityReason.set(''); this.bulkFacilityError.set(null); this.facilitySelectionOpen.set(false); this.toast.success('Facilities updated'); this.refresh();
      },
      error: error => {
        this.busy.set(false);
        this.bulkFacilityPhase.set(null);
        this.bulkFacilityError.set(this.validationMessage(error));
        if (error?.error && typeof error.error === 'object' && 'impact_token' in error.error) {
          this.bulkFacilityImpact.set(null);
          this.bulkFacilityError.set('The facility assignment changed while you were reviewing it. Review the selection and try again.');
        }
      },
    });
  }
  confirmBulkFacilities(): void {
    const impact = this.bulkFacilityImpact(); const ids = this.bulkFacilityIds();
    if (!impact || !ids.length || !this.canOpsManage() || !this.bulkFacilityReason().trim() || this.busy()) return;
    this.bulkFacilityError.set(null);
    this.bulkFacilityPhase.set('restoring');
    this.submitBulkFacilityAssignment(impact, true, this.bulkFacilityReason().trim());
  }
  cancelBulkFacilities(): void { if (!this.busy()) { this.bulkFacilityPhase.set(null); this.bulkFacilityImpact.set(null); this.bulkFacilityReason.set(''); this.bulkFacilityError.set(null); } }
  layoutEditing(): Layout | null { const id = this.editingLayoutId(); return id === null ? null : this.layouts().find(item => item.id === id) || null; }
  layoutCreated(layout: LayoutType): void { this.layoutTypes.update(values => [...values.filter(item => item.public_id !== layout.public_id), layout]); }
  saveLayoutSelection(value: { layoutCode: string; capacity: number; reactivation: boolean }): void {
    if (!this.canOpsManage()) return;
    if (value.reactivation) { this.pendingLayoutValue.set(value); this.confirmAction.set({ kind: 'layout-reactivate', id: this.editingLayoutId() || 0, label: this.layoutLabel(value.layoutCode) }); return; }
    this.dispatchLayoutValue(value);
  }
  private readonly pendingLayoutValue = signal<{ layoutCode: string; capacity: number; reactivation: boolean } | null>(null);
  private dispatchLayoutValue(value: { layoutCode: string; capacity: number; reactivation: boolean }): void {
    const id = this.editingLayoutId();
    const request = this.spaceId() === null ? id === null ? this.service.saveLayout(this.venueId(), { layout_code: value.layoutCode, capacity: value.capacity }) : this.service.updateLayout(this.venueId(), id, { layout_code: value.layoutCode, capacity: value.capacity, reactivate: value.reactivation }) : id === null ? this.service.saveSpaceLayout(this.venueId(), this.spaceId()!, { layout_code: value.layoutCode, capacity: value.capacity }) : this.service.updateSpaceLayout(this.venueId(), this.spaceId()!, id, { layout_code: value.layoutCode, capacity: value.capacity, reactivate: value.reactivation });
    this.mutate(request, id === null ? 'Layout added' : 'Layout updated', () => this.closeLayoutDrawer());
  }
  galleryPhotos(): VenuePhoto[] { return this.photos().filter(photo => !photo.is_cover && photo.is_active); }
  galleryRows(): VenuePhoto[] { return this.photos().filter(photo => !photo.is_cover && (this.showRemovedPhotos() || photo.is_active)); }
  coverPhoto(): VenuePhoto | null { return this.photos().find(photo => photo.is_cover && photo.is_active) || null; }
  galleryIndex(photo: VenuePhoto): number { return this.galleryPhotos().findIndex(item => item.id === photo.id); }
  toggleRemovedPhotos(): void { if (!this.canOpsRead()) return; this.showRemovedPhotos.update(value => !value); this.refresh(); }

  saveLayout(): void {
    if (!this.canOpsManage()) return;
    const code = this.layoutCode().trim(); const capacity = this.layoutCapacity(); if (!code || !capacity || capacity < 1) { this.message.set('Enter a layout name and a positive capacity.'); return; }
    const id = this.editingLayoutId(); const request = this.spaceId() === null ? id === null ? this.service.saveLayout(this.venueId(), { layout_code: code, capacity }) : this.service.updateLayout(this.venueId(), id, { layout_code: code, capacity }) : id === null ? this.service.saveSpaceLayout(this.venueId(), this.spaceId()!, { layout_code: code, capacity }) : this.service.updateSpaceLayout(this.venueId(), this.spaceId()!, id, { layout_code: code, capacity });
    this.mutate(request, id === null ? 'Layout added' : 'Layout updated', () => this.closeLayoutDrawer());
  }
  openLayout(layout?: Layout): void { if (layout) this.editLayout(layout); else this.resetLayout(); this.layoutDrawerOpen.set(true); }
  editLayout(layout: Layout): void { this.editingLayoutId.set(layout.id); this.layoutCode.set(layout.layout_code); this.layoutCapacity.set(layout.capacity); }
  resetLayout(): void { this.editingLayoutId.set(null); this.layoutCode.set(''); this.layoutCapacity.set(null); }
  closeLayoutDrawer(): void { this.layoutDrawerOpen.set(false); this.resetLayout(); }

  assignFacility(): void { const facility = this.selectedFacility(); if (!facility || !this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.assignFacility(this.venueId(), facility, this.facilityNotes()) : this.service.assignSpaceFacility(this.venueId(), this.spaceId()!, facility, this.facilityNotes()); this.mutate(request, 'Facility assigned', () => this.closeFacilityDrawer()); }
  openFacility(assignment?: FacilityAssignment): void { this.selectedFacility.set(null); this.facilityNotes.set(''); if (assignment) this.editFacility(assignment); else this.resetFacility(); this.facilityDrawerOpen.set(true); }
  editFacility(assignment: FacilityAssignment): void { this.editingFacilityId.set(assignment.id); this.selectedFacility.set(assignment.facility); this.editingFacilityNotes.set(assignment.notes || ''); }
  resetFacility(): void { this.editingFacilityId.set(null); this.editingFacilityNotes.set(''); }
  saveFacilityNotes(): void { const id = this.editingFacilityId(); if (id === null || !this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.updateFacilityAssignment(this.venueId(), id, { notes: this.editingFacilityNotes() }) : this.service.updateSpaceFacilityAssignment(this.venueId(), this.spaceId()!, id, { notes: this.editingFacilityNotes() }); this.mutate(request, 'Assignment notes updated', () => this.closeFacilityDrawer()); }
  closeFacilityDrawer(): void { this.facilityDrawerOpen.set(false); this.resetFacility(); this.selectedFacility.set(null); this.facilityNotes.set(''); }
  updateFacilityNotes(assignment: FacilityAssignment): void { if (!this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.updateFacilityAssignment(this.venueId(), assignment.id, { is_active: !assignment.is_active, reactivate: !assignment.is_active }) : this.service.updateSpaceFacilityAssignment(this.venueId(), this.spaceId()!, assignment.id, { is_active: !assignment.is_active, reactivate: !assignment.is_active }); this.mutate(request, assignment.is_active ? 'Facility assignment removed' : 'Facility assignment restored'); }

  startDefinition(definition?: FacilityDefinition): void { this.editingDefinitionId.set(definition?.id ?? null); this.definitionName.set(definition?.name || ''); this.definitionSlug.set(definition?.slug || ''); this.definitionCategory.set(definition?.category || ''); this.definitionDescription.set(definition?.description || ''); }
  openCatalogue(): void { this.catalogueDrawerOpen.set(true); this.startDefinition(); }
  closeCatalogue(): void { this.catalogueDrawerOpen.set(false); this.startDefinition(); }
  saveDefinition(): void { const name = this.definitionName().trim(); if (!name || !this.canOpsManage()) { this.message.set('Enter a facility definition name.'); return; } const id = this.editingDefinitionId(); const slug = id === null ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : this.definitionSlug().trim(); const value = { name, slug, category: this.definitionCategory().trim(), description: this.definitionDescription().trim() }; const request = id === null ? this.service.createFacilityDefinition({ ...value, is_active: true }) : this.service.updateFacilityDefinition(id, value); this.mutate(request, id === null ? 'Facility definition created' : 'Facility definition updated', () => this.startDefinition()); }

  openRate(rate?: Rate): void { this.editingRateId.set(rate?.id ?? null); this.rateDrawerOpen.set(true); }
  closeRate(): void { this.rateDrawerOpen.set(false); this.editingRateId.set(null); }
  saveRateDraft(value: HireRateDraft): void {
    if (!this.canOpsManage()) return;
    const id = this.editingRateId();
    const payload = { ...value, amount: value.charging_basis === 'FREE' ? '0' : value.charging_basis === 'QUOTE_REQUIRED' ? null : value.amount, is_active: true };
    const request = this.spaceId() === null
      ? id === null ? this.service.createRate(this.venueId(), payload) : this.service.updateRate(this.venueId(), id, payload)
      : id === null ? this.service.createSpaceRate(this.venueId(), this.spaceId()!, payload) : this.service.updateSpaceRate(this.venueId(), this.spaceId()!, id, payload);
    this.mutate(request, id === null ? 'Hire rate added' : 'Hire rate updated', () => this.closeRate());
  }

  pricingTypeLabel(value: string): string { return ({ FIXED: 'Fixed price', STARTING_FROM: 'Starting from', FREE: 'Free', QUOTE_REQUIRED: 'Price on request' } as Record<string, string>)[value] || 'Price on request'; }
  chargingBasisLabel(value: string): string { return ({ HOURLY: 'Per hour', DAILY: 'Per day', SESSION: 'Per session', EVENT: 'Per event', OTHER: 'Other' } as Record<string, string>)[value] || 'Other'; }
  formatRatePrice(rate: Rate): string {
    if (rate.charging_basis === 'FREE') return 'Free';
    if (rate.charging_basis === 'QUOTE_REQUIRED' || rate.amount === null || rate.amount === undefined) return 'On request';
    const amount = Number(rate.amount);
    if (!Number.isFinite(amount)) return `${rate.currency_code} ${rate.amount}`;
    try { return `${rate.charging_basis === 'STARTING_FROM' ? 'From ' : ''}${new Intl.NumberFormat(undefined, { style: 'currency', currency: rate.currency_code }).format(amount)}`; }
    catch { return `${rate.charging_basis === 'STARTING_FROM' ? 'From ' : ''}${rate.currency_code} ${rate.amount}`; }
  }

  openContact(contact?: VenueContact): void { this.editingContactId.set(contact?.id ?? null); this.contactDrawerOpen.set(true); }
  closeContact(): void { this.contactDrawerOpen.set(false); this.editingContactId.set(null); }
  activePrimaryContact(): VenueContact | null { return this.contacts().find(contact => contact.is_active && contact.is_primary) || null; }
  saveContactDraft(value: VenueContactDraft): void {
    if (!this.canContactManage()) return;
    const id = this.editingContactId();
    const request = id === null ? this.service.createContact(this.venueId(), value) : this.service.updateContact(this.venueId(), id, value);
    this.mutate(request, id === null ? 'Contact added' : 'Contact updated', () => this.closeContact(), false);
  }
  requestContactState(contact: VenueContact): void { if (this.canContactManage()) this.confirmAction.set({ kind: 'contact', id: contact.id, label: contact.name, active: contact.is_active }); }

  openPhotoDrawer(mode: VenuePhotoWriteMode, photo?: VenuePhoto): void { if (!this.canOpsManage()) return; this.editingPhotoId.set(photo?.id ?? null); this.selectedPhotoFile.set(null); this.photoDrawerError.set(null); this.revokeSelectedPhotoPreview(); this.photoDrawerMode.set(mode); }
  closePhotoDrawer(): void { this.photoDrawerMode.set(null); this.editingPhotoId.set(null); this.selectedPhotoFile.set(null); this.photoDrawerError.set(null); this.revokeSelectedPhotoPreview(); }
  photoDrawerPhoto(): VenuePhoto | null { const id = this.editingPhotoId(); return id === null ? null : this.photos().find(photo => photo.id === id) || null; }
  photoSelected(file: File | null): void { this.photoDrawerError.set(null); this.revokeSelectedPhotoPreview(); if (!file) { this.selectedPhotoFile.set(null); return; } if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { this.selectedPhotoFile.set(null); this.photoDrawerError.set('Choose a JPEG, PNG or WebP image within the configured size limit.'); return; } this.selectedPhotoFile.set(file); this.selectedPhotoPreviewUrl.set(URL.createObjectURL(file)); }
  savePhotoDraft(value: VenuePhotoDraft): void {
    if (!this.canOpsManage() || this.photoBusy()) return;
    const mode = this.photoDrawerMode(); const photo = this.photoDrawerPhoto();
    const metadata = { title: value.title.trim(), caption: value.caption.trim(), alt_text: value.alt_text.trim() };
    let request: Observable<unknown>; let success: string;
    if (mode === 'edit' && photo) { request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), photo.id, metadata) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, photo.id, metadata); success = 'Photograph metadata updated'; }
    else if (mode === 'replace' && photo && value.file) { const replacement = { file: value.file, is_cover: photo.is_cover, is_active: true }; request = this.spaceId() === null ? this.service.replacePhoto(this.venueId(), photo.id, replacement) : this.service.replaceSpacePhoto(this.venueId(), this.spaceId()!, photo.id, replacement); success = photo.is_cover ? 'Cover photograph replaced' : 'Photograph replaced'; }
    else if ((mode === 'cover' || mode === 'gallery') && value.file) { const upload = { file: value.file, ...metadata, is_cover: mode === 'cover' }; request = this.spaceId() === null ? this.service.uploadPhoto(this.venueId(), upload) : this.service.uploadSpacePhoto(this.venueId(), this.spaceId()!, upload); success = mode === 'cover' ? 'Cover photograph uploaded' : 'Photograph uploaded'; }
    else { this.photoDrawerError.set('Choose a photograph before continuing.'); return; }
    this.photoBusy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { if (!this.canOpsManage()) { this.photoBusy.set(false); this.closePhotoDrawer(); return; } if (mode === 'replace' && photo) this.invalidatePhotoPreview(photo); this.photoBusy.set(false); this.closePhotoDrawer(); this.toast.success(success); this.refresh(); }, error: () => { this.photoBusy.set(false); this.photoDrawerError.set('The photograph could not be saved.'); this.toast.error('Photograph update failed'); } });
  }
  previewPhoto(photo: VenuePhoto): void { const url = this.securePreview(photo); if (url && !url.startsWith('data:')) window.open(url, '_blank', 'noopener,noreferrer'); else this.retryPhoto(photo); }
  setCover(photo: VenuePhoto): void { this.updatePhotoState(photo, { is_cover: !photo.is_cover }, 'Cover photograph updated'); }
  private updatePhotoState(photo: VenuePhoto, value: Partial<VenuePhoto>, success: string): void { if (!this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), photo.id, value) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, photo.id, value); this.mutate(request, success); }

  reorder(photo: VenuePhoto, direction: -1 | 1): void { if (this.reorderBusy() || !this.canOpsManage() || !photo.is_active || photo.is_cover) return; const photos = this.galleryPhotos(); const current = photos.findIndex(item => item.id === photo.id); const target = current + direction; if (current < 0 || target < 0 || target >= photos.length) return; [photos[current], photos[target]] = [photos[target], photos[current]]; this.reorderBusy.set(true); const request = this.spaceId() === null ? this.service.reorderPhotos(this.venueId(), photos.map(item => item.id)) : this.service.reorderSpacePhotos(this.venueId(), this.spaceId()!, photos.map(item => item.id)); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.photos.set(value); this.reorderBusy.set(false); this.toast.success('Gallery order updated'); }, error: () => { this.reorderBusy.set(false); this.message.set('The gallery order could not be saved.'); this.toast.error('Gallery order failed'); } }); }

  requestAction(action: ConfirmAction): void { if (this.canOpsManage()) this.confirmAction.set(action); }
  confirmTitle(): string { const action = this.confirmAction(); return action?.kind === 'layout' ? 'Remove layout?' : action?.kind === 'facility' && action.active ? 'Remove facility?' : action?.kind === 'rate' && action.active ? 'Remove hire rate?' : action?.kind === 'contact' && action.active ? 'Remove contact?' : action?.kind === 'photo' && action.active ? 'Remove photograph?' : 'Confirm operational change'; }
  confirmActionLabel(): string { const action = this.confirmAction(); return action?.kind === 'layout' ? 'Remove layout' : action?.kind === 'facility' && action.active ? 'Remove facility' : action?.kind === 'rate' && action.active ? 'Remove rate' : action?.kind === 'contact' && action.active ? 'Remove contact' : action?.kind === 'photo' && action.active ? 'Remove photograph' : 'Confirm'; }
  confirmVariant(): 'primary' | 'destructive' { const action = this.confirmAction(); return action?.kind === 'layout' || (action?.kind === 'facility' && action.active) || (action?.kind === 'rate' && action.active) || (action?.kind === 'contact' && action.active) || (action?.kind === 'photo' && action.active) ? 'destructive' : 'primary'; }
  confirmActionIconPath(): string | null { const action = this.confirmAction(); return action?.kind === 'layout' || (action?.kind === 'facility' && action.active) || (action?.kind === 'rate' && action.active) || (action?.kind === 'contact' && action.active) || (action?.kind === 'photo' && action.active) ? 'M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3' : null; }
  displayConfirmMessage(): string {
    const action = this.confirmAction();
    if (action?.kind === 'layout') return `Are you sure you want to remove \u201c${action.label}\u201d from this ${this.isSpace() ? 'space' : 'venue'}?\nYou can restore this layout later if needed.`;
    if (action?.kind === 'facility' && action.active) return `Are you sure you want to remove \u201c${action.label}\u201d from this ${this.isSpace() ? 'space' : 'venue'}?\nYou can restore this facility later if needed.`;
    if (action?.kind === 'rate' && action.active) return `Are you sure you want to remove \u201c${action.label}\u201d from this ${this.isSpace() ? 'space' : 'venue'}?\nYou can restore this hire rate later if needed.`;
    if (action?.kind === 'contact' && action.active) return `Are you sure you want to remove \u201c${action.label}\u201d from this venue?`;
    if (action?.kind === 'photo' && action.active) return `Are you sure you want to remove \u201c${action.label}\u201d from this ${this.isSpace() ? 'space' : 'venue'}?\nYou can restore this photograph later if needed.`;
    return this.confirmMessage();
  }
  confirmMessage(): string { const action = this.confirmAction(); if (!action) return 'Confirm this operation?'; if (action.kind === 'layout-reactivate') return `This will restore “${action.label}” and revalidate its capacity against the current Venue or Space limits.`; if (action.kind === 'layout' || action.kind === 'facility' || action.kind === 'photo') return `This will remove “${action.label}” from the active operational data.`; return `This will ${'active' in action && action.active ? 'deactivate' : 'reactivate'} “${action.label}”.`; }
  confirm(): void { const action = this.confirmAction(); if (!action || this.confirmBusy()) return; if (action.kind === 'layout-reactivate') { const value = this.pendingLayoutValue(); this.confirmAction.set(null); this.pendingLayoutValue.set(null); if (value) this.dispatchLayoutValue(value); return; } this.confirmBusy.set(true); let request: Observable<unknown>; if (action.kind === 'layout') request = this.spaceId() === null ? this.service.deleteLayout(this.venueId(), action.id) : this.service.deleteSpaceLayout(this.venueId(), this.spaceId()!, action.id); else if (action.kind === 'facility') { request = action.active ? (this.spaceId() === null ? this.service.deleteFacilityAssignment(this.venueId(), action.id) : this.service.deleteSpaceFacilityAssignment(this.venueId(), this.spaceId()!, action.id)) : (this.spaceId() === null ? this.service.updateFacilityAssignment(this.venueId(), action.id, { is_active: true, reactivate: true }) : this.service.updateSpaceFacilityAssignment(this.venueId(), this.spaceId()!, action.id, { is_active: true, reactivate: true })); } else if (action.kind === 'definition') request = this.service.updateFacilityDefinition(action.id, { is_active: !action.active }); else if (action.kind === 'rate') request = this.spaceId() === null ? this.service.updateRate(this.venueId(), action.id, { is_active: !action.active }) : this.service.updateSpaceRate(this.venueId(), this.spaceId()!, action.id, { is_active: !action.active }); else if (action.kind === 'contact') request = this.service.updateContact(this.venueId(), action.id, { is_active: !action.active }); else request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), action.id, { is_active: !action.active }) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, action.id, { is_active: !action.active }); const active = 'active' in action ? action.active : true; request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.confirmBusy.set(false); this.confirmAction.set(null); this.toast.success(active ? 'Item deactivated' : 'Item reactivated'); this.refresh(); }, error: () => { this.confirmBusy.set(false); this.message.set('The requested operation could not be completed.'); this.toast.error('Operation failed'); } }); }
  dispatchConfirmation(): void { if (!this.canOpsManage()) { this.confirmAction.set(null); return; } this.confirm(); }
  cancelConfirm(): void { if (!this.confirmBusy()) this.confirmAction.set(null); }

  photoKey(photo: VenuePhoto): string { return `${this.spaceId() ?? 'venue'}:${photo.id}`; }
  securePreview(photo: VenuePhoto): string { return photo.is_active ? this.photoSources()[this.photoKey(photo)] || '' : 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22100%22%3E%3Crect width=%22160%22 height=%22100%22 fill=%22%23f1f3f5%22/%3E%3Ctext x=%2280%22 y=%2255%22 text-anchor=%22middle%22 fill=%22%236b7280%22%3ERemoved%3C/text%3E%3C/svg%3E'; }
  retryPhoto(photo: VenuePhoto): void { this.invalidatePhotoPreview(photo); this.loadPhotoPreviews([photo]); }
  private applyPhotoCollection(values: VenuePhoto[]): void {
    const retainedKeys = new Set(values.filter(photo => photo.is_active).map(photo => this.photoKey(photo)));
    Object.keys(this.photoSources()).filter(key => !retainedKeys.has(key)).forEach(key => this.removePhotoSource(key));
    Array.from(this.previewControllers.keys()).filter(key => !retainedKeys.has(key)).forEach(key => { this.previewControllers.get(key)?.abort(); this.previewControllers.delete(key); });
    this.photos.set(values);
    this.loadPhotoPreviews(values);
  }
  loadPhotoPreviews(photos: VenuePhoto[]): void { photos.filter(photo => photo.is_active).forEach(photo => { const key = this.photoKey(photo); if (this.photoSources()[key] || this.previewControllers.has(key)) return; const controller = new AbortController(); this.previewControllers.set(key, controller); const accessUrl = this.spaceId() === null ? this.service.photoAccessUrl(this.venueId(), photo.id) : this.service.spacePhotoAccessUrl(this.venueId(), this.spaceId()!, photo.id); const previewUrl = this.spaceId() === null ? this.service.photoPreviewUrl(this.venueId(), photo.id) : this.service.spacePhotoPreviewUrl(this.venueId(), this.spaceId()!, photo.id); this.media.load$(accessUrl, previewUrl, controller.signal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: bytes => { this.previewControllers.delete(key); if (controller.signal.aborted || !this.canOpsRead()) return; const url = URL.createObjectURL(new Blob([bytes], { type: photo.mime_type || 'image/jpeg' })); this.photoSources.update(values => ({ ...values, [key]: url })); }, error: () => { this.previewControllers.delete(key); if (!controller.signal.aborted) this.message.set('One or more photograph previews could not be loaded.'); } }); }); }
  private invalidatePhotoPreview(photo: VenuePhoto): void { const key = this.photoKey(photo); this.previewControllers.get(key)?.abort(); this.previewControllers.delete(key); this.removePhotoSource(key); }
  private removePhotoSource(key: string): void { const url = this.photoSources()[key]; if (url) URL.revokeObjectURL(url); this.photoSources.update(values => { const next = { ...values }; delete next[key]; return next; }); }
  private clearPhotoSources(): void { this.previewGeneration++; this.previewControllers.forEach(controller => controller.abort()); this.previewControllers.clear(); Object.values(this.photoSources()).forEach(url => URL.revokeObjectURL(url)); this.photoSources.set({}); }
  private revokeSelectedPhotoPreview(): void { const url = this.selectedPhotoPreviewUrl(); if (url) URL.revokeObjectURL(url); this.selectedPhotoPreviewUrl.set(null); }
  private clearProtectedState(): void { this.clearPhotoSources(); this.closePhotoDrawer(); this.layouts.set([]); this.facilities.set([]); this.catalogueFacilities.set([]); this.facilityCategories.set([]); this.layoutTypes.set([]); this.definitions.set([]); this.rates.set([]); this.contacts.set([]); this.photos.set([]); this.facilitySelectionOpen.set(false); this.contactDrawerOpen.set(false); this.bulkFacilityPhase.set(null); this.bulkFacilityImpact.set(null); this.bulkFacilityError.set(null); }
  private mutate(request: Observable<any>, success: string, after?: () => void, requiresOpsManage = true): void { if (requiresOpsManage ? !this.canOpsManage() : !this.canContactManage()) return; this.busy.set(true); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); after?.(); this.toast.success(success); this.refresh(); }, error: () => { this.busy.set(false); this.message.set('The requested operation could not be completed.'); this.toast.error('Operation failed'); } }); }
  private validationMessage(error: { error?: unknown }): string { const body = error?.error; if (body && typeof body === 'object') { const values = Object.values(body as Record<string, unknown>).flatMap(value => Array.isArray(value) ? value : [value]).filter(value => typeof value === 'string'); if (values.length) return values.join(' '); } return 'The requested operation could not be completed.'; }
  ngOnDestroy(): void { this.clearProtectedState(); }
}
