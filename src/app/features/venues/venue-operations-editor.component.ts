import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, Injector, input, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { VenueService } from '../../core/venues/venue.service';
import { FacilityDefinition, LifecycleState, VenueContact, VenueFacility, VenueHireRate, VenueLayoutCapacity, VenuePhoto, VenueSpaceFacility, VenueSpaceHireRate, VenueSpaceLayoutCapacity } from '../../core/venues/venue.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ToastService } from '../../shared/ui/toast.service';

type Layout = VenueLayoutCapacity | VenueSpaceLayoutCapacity;
type FacilityAssignment = VenueFacility | VenueSpaceFacility;
type Rate = VenueHireRate | VenueSpaceHireRate;
type OperationsTab = 'facilities' | 'rates' | 'photos' | 'contacts';
type ConfirmAction =
  | { kind: 'layout'; id: number; label: string }
  | { kind: 'facility'; id: number; label: string }
  | { kind: 'definition'; id: number; label: string; active: boolean }
  | { kind: 'rate'; id: number; label: string; active: boolean }
  | { kind: 'contact'; id: number; label: string; active: boolean }
  | { kind: 'photo'; id: number; label: string; active: boolean };

@Component({
  selector: 'app-venue-operations-editor',
  imports: [CommonModule, FormsModule, ConfirmationDialogComponent, CrmDrawerComponent],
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
  private readonly media = inject(ProtectedMediaService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly loadedVenueState = signal<LifecycleState | null>(null);
  private readonly loadedSpaceState = signal<LifecycleState | null>(null);

  readonly layouts = signal<Layout[]>([]);
  readonly facilities = signal<FacilityAssignment[]>([]);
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
  readonly contactName = signal('');
  readonly contactRole = signal('');
  readonly contactEmail = signal('');
  readonly contactPhone = signal('');
  readonly contactNotes = signal('');
  readonly contactPrimary = signal(false);
  readonly contactActive = signal(true);
  readonly editingContactId = signal<number | null>(null);
  readonly editingPhotoId = signal<number | null>(null);
  readonly photoTitle = signal('');
  readonly photoCaption = signal('');
  readonly photoAltText = signal('');
  readonly confirmAction = signal<ConfirmAction | null>(null);
  readonly confirmBusy = signal(false);
  readonly photoSources = signal<Record<string, string>>({});

  private readonly previewControllers = new Map<string, AbortController>();
  private previewGeneration = 0;

  constructor() {}

  ngOnInit(): void {
    effect(() => {
      const ready = this.access.status() === 'ready' && this.canOpsRead();
      if (!ready && (this.layouts().length || this.facilities().length || this.definitions().length || this.rates().length || this.contacts().length || this.photos().length || Object.keys(this.photoSources()).length)) this.clearProtectedState();
      if (!this.access.hasCapability('EVENTS_VENUE_CONTACT_READ') && this.contacts().length) this.contacts.set([]);
      if (!this.canOpsManage()) this.confirmAction.set(null);
    }, { injector: this.injector });
    effect(() => { const id = this.venueId(); this.service.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: venue => this.loadedVenueState.set(venue.lifecycle_state) }); if (this.spaceId() !== null) this.service.spaces(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: spaces => this.loadedSpaceState.set(spaces.find(space => space.id === this.spaceId())?.lifecycle_state || null) }); }, { injector: this.injector });
    if (this.canOpsRead() || this.activeTab() === 'contacts') this.refresh();
  }

  canOpsRead(): boolean { return this.access.hasCapability('EVENTS_READ') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ'); }
  canOpsManage(): boolean { return this.venueLifecycleState() !== 'ARCHIVED' && this.spaceLifecycleState() !== 'ARCHIVED' && this.loadedVenueState() !== null && this.loadedVenueState() !== 'ARCHIVED' && (this.spaceId() === null ? true : this.loadedSpaceState() !== null && this.loadedSpaceState() !== 'ARCHIVED') && this.access.hasCapability('EVENTS_VENUE_MANAGE') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_MANAGE'); }
  canContactManage(): boolean { return this.venueLifecycleState() !== 'ARCHIVED' && this.loadedVenueState() !== null && this.loadedVenueState() !== 'ARCHIVED' && this.access.hasCapability('EVENTS_VENUE_CONTACT_MANAGE'); }
  isSpace(): boolean { return this.spaceId() !== null; }

  refresh(): void {
    this.clearPhotoSources();
    if (this.activeTab() === 'contacts' && !this.canOpsRead()) {
      if (!this.isSpace() && this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.service.contacts(this.venueId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { if (this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.contacts.set(values); } });
      return;
    }
    if (!this.canOpsRead()) { this.clearProtectedState(); return; }
    const id = this.venueId(); const space = this.spaceId(); this.message.set(null);
    this.load(this.service.facilityDefinitions(), values => this.definitions.set(values), 'Facility definitions could not be loaded.');
    if (space === null) {
      this.load(this.service.layouts(id), values => this.layouts.set(values), 'Layouts could not be loaded.');
      this.load(this.service.facilities(id), values => this.facilities.set(values), 'Facilities could not be loaded.');
      this.load(this.service.rates(id), values => this.rates.set(values), 'Hire rates could not be loaded.');
      if (this.access.hasCapability('EVENTS_VENUE_CONTACT_READ')) this.load(this.service.contacts(id), values => this.contacts.set(values), 'Venue contacts could not be loaded.');
      this.load(this.service.photos(id, this.showRemovedPhotos() ? 'all' : 'active'), values => { this.photos.set(values); this.loadPhotoPreviews(values); }, 'Photographs could not be loaded.');
    } else {
      this.load(this.service.spaceLayouts(id, space), values => this.layouts.set(values), 'Space layouts could not be loaded.');
      this.load(this.service.spaceFacilities(id, space), values => this.facilities.set(values), 'Space facilities could not be loaded.');
      this.load(this.service.spaceRates(id, space), values => this.rates.set(values), 'Space hire rates could not be loaded.');
      this.load(this.service.spacePhotos(id, space, this.showRemovedPhotos() ? 'all' : 'active'), values => { this.photos.set(values); this.loadPhotoPreviews(values); }, 'Space photographs could not be loaded.');
    }
  }

  private load<T>(request: Observable<T>, apply: (value: T) => void, error: string): void { request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (this.canOpsRead()) apply(value); }, error: () => { if (this.canOpsRead()) this.message.set(error); } }); }
  filteredDefinitions(): FacilityDefinition[] { const query = this.facilitySearch().trim().toLowerCase(); return this.definitions().filter(item => item.is_active && (!query || `${item.name} ${item.category || ''}`.toLowerCase().includes(query))); }
  definitionLabel(id: number): string { return this.definitions().find(item => item.id === id)?.name || `Facility #${id}`; }
  galleryPhotos(): VenuePhoto[] { return this.photos().filter(photo => !photo.is_cover && photo.is_active); }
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
  updateFacilityNotes(assignment: FacilityAssignment): void { if (!this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.updateFacilityAssignment(this.venueId(), assignment.id, { is_active: !assignment.is_active }) : this.service.updateSpaceFacilityAssignment(this.venueId(), this.spaceId()!, assignment.id, { is_active: !assignment.is_active }); this.mutate(request, assignment.is_active ? 'Facility assignment removed' : 'Facility assignment restored'); }

  startDefinition(definition?: FacilityDefinition): void { this.editingDefinitionId.set(definition?.id ?? null); this.definitionName.set(definition?.name || ''); this.definitionSlug.set(definition?.slug || ''); this.definitionCategory.set(definition?.category || ''); this.definitionDescription.set(definition?.description || ''); }
  openCatalogue(): void { this.catalogueDrawerOpen.set(true); this.startDefinition(); }
  closeCatalogue(): void { this.catalogueDrawerOpen.set(false); this.startDefinition(); }
  saveDefinition(): void { const name = this.definitionName().trim(); if (!name || !this.canOpsManage()) { this.message.set('Enter a facility definition name.'); return; } const id = this.editingDefinitionId(); const slug = id === null ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : this.definitionSlug().trim(); const value = { name, slug, category: this.definitionCategory().trim(), description: this.definitionDescription().trim() }; const request = id === null ? this.service.createFacilityDefinition({ ...value, is_active: true }) : this.service.updateFacilityDefinition(id, value); this.mutate(request, id === null ? 'Facility definition created' : 'Facility definition updated', () => this.startDefinition()); }

  startRate(rate?: Rate): void { this.editingRateId.set(rate?.id ?? null); this.rateName.set(rate?.name || ''); this.rateAmount.set(rate?.amount === null || rate?.amount === undefined ? null : String(rate.amount)); this.rateCurrency.set(rate?.currency_code || 'GBP'); this.rateUnit.set(rate?.unit || 'SESSION'); this.chargingBasis.set(rate?.charging_basis || 'FIXED'); this.rateConditions.set(rate?.conditions || ''); }
  saveRate(): void { if (!this.canOpsManage()) return; const basis = this.chargingBasis(); if (!this.rateName().trim() || (basis !== 'FREE' && basis !== 'QUOTE_REQUIRED' && !this.rateAmount())) { this.message.set('Enter a name and a valid amount for this pricing type.'); return; } const value = { name: this.rateName().trim(), amount: basis === 'FREE' || basis === 'QUOTE_REQUIRED' ? null : this.rateAmount(), currency_code: this.rateCurrency().trim().toUpperCase(), unit: this.rateUnit().trim(), charging_basis: basis, conditions: this.rateConditions().trim(), is_active: true }; const id = this.editingRateId(); const request = this.spaceId() === null ? id === null ? this.service.createRate(this.venueId(), value) : this.service.updateRate(this.venueId(), id, value) : id === null ? this.service.createSpaceRate(this.venueId(), this.spaceId()!, value) : this.service.updateSpaceRate(this.venueId(), this.spaceId()!, id, value); this.mutate(request, id === null ? 'Hire rate added' : 'Hire rate updated', () => this.startRate()); }

  startContact(contact?: VenueContact): void { this.editingContactId.set(contact?.id ?? null); this.contactName.set(contact?.name || ''); this.contactRole.set(contact?.role || ''); this.contactEmail.set(contact?.email || ''); this.contactPhone.set(contact?.phone || ''); this.contactNotes.set(contact?.notes || ''); this.contactPrimary.set(contact?.is_primary ?? false); this.contactActive.set(contact?.is_active ?? true); }
  saveContact(): void { if (!this.contactName().trim() || !this.canContactManage()) { this.message.set('Enter a contact name and confirm contact-management access.'); return; } const value = { name: this.contactName().trim(), role: this.contactRole().trim(), email: this.contactEmail().trim(), phone: this.contactPhone().trim(), notes: this.contactNotes().trim(), is_primary: this.contactPrimary(), is_active: this.contactActive() }; const id = this.editingContactId(); const request = id === null ? this.service.createContact(this.venueId(), value) : this.service.updateContact(this.venueId(), id, value); this.mutate(request, id === null ? 'Contact added' : 'Contact updated', () => this.startContact(), false); }
  requestContactState(contact: VenueContact): void { if (this.canContactManage()) this.confirmAction.set({ kind: 'contact', id: contact.id, label: contact.name, active: contact.is_active }); }

  upload(event: Event, isCover = false): void { if (!this.canOpsManage() || this.photoBusy()) return; const input = event.target as HTMLInputElement; const file = input.files?.[0]; input.value = ''; if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { this.message.set('Choose a JPEG, PNG or WebP image within the configured size limit.'); return; } this.photoBusy.set(true); const value = { file, is_cover: isCover }; const request = this.spaceId() === null ? this.service.uploadPhoto(this.venueId(), value) : this.service.uploadSpacePhoto(this.venueId(), this.spaceId()!, value); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.photoBusy.set(false); this.toast.success(isCover ? 'Cover photograph uploaded' : 'Photograph uploaded'); this.refresh(); }, error: () => { this.photoBusy.set(false); this.message.set('The photograph could not be uploaded.'); this.toast.error('Photograph upload failed'); } }); }
  replacePhoto(event: Event, photo: VenuePhoto): void { if (!this.canOpsManage() || this.photoBusy()) return; const input = event.target as HTMLInputElement; const file = input.files?.[0]; input.value = ''; if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { this.message.set('Choose a JPEG, PNG or WebP image within the configured size limit.'); return; } this.photoBusy.set(true); const value = { file, is_cover: photo.is_cover, is_active: true }; const request = this.spaceId() === null ? this.service.replacePhoto(this.venueId(), photo.id, value) : this.service.replaceSpacePhoto(this.venueId(), this.spaceId()!, photo.id, value); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.photoBusy.set(false); this.toast.success(photo.is_cover ? 'Cover photograph replaced' : 'Photograph replaced'); this.refresh(); }, error: () => { this.photoBusy.set(false); this.message.set('The photograph replacement could not be completed.'); this.toast.error('Photograph replacement failed'); } }); }
  startPhoto(photo: VenuePhoto): void { this.editingPhotoId.set(photo.id); this.photoTitle.set(photo.title || ''); this.photoCaption.set(photo.caption || ''); this.photoAltText.set(photo.alt_text || ''); }
  savePhoto(): void { const id = this.editingPhotoId(); if (id === null || !this.canOpsManage()) return; const value = { title: this.photoTitle().trim(), caption: this.photoCaption().trim(), alt_text: this.photoAltText().trim() }; const request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), id, value) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, id, value); this.mutate(request, 'Photograph metadata updated', () => this.editingPhotoId.set(null)); }
  setCover(photo: VenuePhoto): void { this.updatePhotoState(photo, { is_cover: !photo.is_cover }, 'Cover photograph updated'); }
  private updatePhotoState(photo: VenuePhoto, value: Partial<VenuePhoto>, success: string): void { if (!this.canOpsManage()) return; const request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), photo.id, value) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, photo.id, value); this.mutate(request, success); }

  reorder(photo: VenuePhoto, direction: -1 | 1): void { if (this.reorderBusy() || !this.canOpsManage() || !photo.is_active || photo.is_cover) return; const photos = this.galleryPhotos(); const current = photos.findIndex(item => item.id === photo.id); const target = current + direction; if (current < 0 || target < 0 || target >= photos.length) return; [photos[current], photos[target]] = [photos[target], photos[current]]; this.reorderBusy.set(true); const request = this.spaceId() === null ? this.service.reorderPhotos(this.venueId(), photos.map(item => item.id)) : this.service.reorderSpacePhotos(this.venueId(), this.spaceId()!, photos.map(item => item.id)); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.photos.set(value); this.reorderBusy.set(false); this.toast.success('Gallery order updated'); }, error: () => { this.reorderBusy.set(false); this.message.set('The gallery order could not be saved.'); this.toast.error('Gallery order failed'); } }); }

  requestAction(action: ConfirmAction): void { if (this.canOpsManage()) this.confirmAction.set(action); }
  confirmMessage(): string { const action = this.confirmAction(); if (!action) return 'Confirm this operation?'; if (action.kind === 'layout' || action.kind === 'facility' || action.kind === 'photo') return `This will remove “${action.label}” from the active operational data.`; return `This will ${'active' in action && action.active ? 'deactivate' : 'reactivate'} “${action.label}”.`; }
  confirm(): void { const action = this.confirmAction(); if (!action || this.confirmBusy()) return; this.confirmBusy.set(true); let request: Observable<unknown>; if (action.kind === 'layout') request = this.spaceId() === null ? this.service.deleteLayout(this.venueId(), action.id) : this.service.deleteSpaceLayout(this.venueId(), this.spaceId()!, action.id); else if (action.kind === 'facility') request = this.spaceId() === null ? this.service.deleteFacilityAssignment(this.venueId(), action.id) : this.service.deleteSpaceFacilityAssignment(this.venueId(), this.spaceId()!, action.id); else if (action.kind === 'definition') request = this.service.updateFacilityDefinition(action.id, { is_active: !action.active }); else if (action.kind === 'rate') request = this.spaceId() === null ? this.service.updateRate(this.venueId(), action.id, { is_active: !action.active }) : this.service.updateSpaceRate(this.venueId(), this.spaceId()!, action.id, { is_active: !action.active }); else if (action.kind === 'contact') request = this.service.updateContact(this.venueId(), action.id, { is_active: !action.active }); else request = this.spaceId() === null ? this.service.updatePhoto(this.venueId(), action.id, { is_active: !action.active }) : this.service.updateSpacePhoto(this.venueId(), this.spaceId()!, action.id, { is_active: !action.active }); const active = 'active' in action ? action.active : true; request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.confirmBusy.set(false); this.confirmAction.set(null); this.toast.success(active ? 'Item deactivated' : 'Item reactivated'); this.refresh(); }, error: () => { this.confirmBusy.set(false); this.message.set('The requested operation could not be completed.'); this.toast.error('Operation failed'); } }); }
  dispatchConfirmation(): void { if (!this.canOpsManage()) { this.confirmAction.set(null); return; } this.confirm(); }
  cancelConfirm(): void { if (!this.confirmBusy()) this.confirmAction.set(null); }

  photoKey(photo: VenuePhoto): string { return `${this.spaceId() ?? 'venue'}:${photo.id}`; }
  securePreview(photo: VenuePhoto): string { return photo.is_active ? this.photoSources()[this.photoKey(photo)] || '' : 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22100%22%3E%3Crect width=%22160%22 height=%22100%22 fill=%22%23f1f3f5%22/%3E%3Ctext x=%2280%22 y=%2255%22 text-anchor=%22middle%22 fill=%22%236b7280%22%3ERemoved%3C/text%3E%3C/svg%3E'; }
  retryPhoto(photo: VenuePhoto): void { this.loadPhotoPreviews([photo]); }
  loadPhotoPreviews(photos: VenuePhoto[]): void { const generation = ++this.previewGeneration; photos.filter(photo => photo.is_active).forEach(photo => { const key = this.photoKey(photo); if (this.photoSources()[key]) return; this.previewControllers.get(key)?.abort(); const controller = new AbortController(); this.previewControllers.set(key, controller); const accessUrl = this.spaceId() === null ? this.service.photoAccessUrl(this.venueId(), photo.id) : this.service.spacePhotoAccessUrl(this.venueId(), this.spaceId()!, photo.id); const previewUrl = this.spaceId() === null ? this.service.photoPreviewUrl(this.venueId(), photo.id) : this.service.spacePhotoPreviewUrl(this.venueId(), this.spaceId()!, photo.id); this.media.load$(accessUrl, previewUrl, controller.signal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: bytes => { if (generation !== this.previewGeneration || !this.canOpsRead()) return; const url = URL.createObjectURL(new Blob([bytes], { type: photo.mime_type || 'image/jpeg' })); this.photoSources.update(values => ({ ...values, [key]: url })); }, error: () => { if (generation === this.previewGeneration && !controller.signal.aborted) this.message.set('One or more photograph previews could not be loaded.'); } }); }); }
  private clearPhotoSources(): void { this.previewGeneration++; this.previewControllers.forEach(controller => controller.abort()); this.previewControllers.clear(); Object.values(this.photoSources()).forEach(url => URL.revokeObjectURL(url)); this.photoSources.set({}); }
  private clearProtectedState(): void { this.clearPhotoSources(); this.layouts.set([]); this.facilities.set([]); this.definitions.set([]); this.rates.set([]); this.contacts.set([]); this.photos.set([]); }
  private mutate(request: Observable<any>, success: string, after?: () => void, requiresOpsManage = true): void { if (requiresOpsManage ? !this.canOpsManage() : !this.canContactManage()) return; this.busy.set(true); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); after?.(); this.toast.success(success); this.refresh(); }, error: () => { this.busy.set(false); this.message.set('The requested operation could not be completed.'); this.toast.error('Operation failed'); } }); }
  ngOnDestroy(): void { this.clearProtectedState(); }
}
