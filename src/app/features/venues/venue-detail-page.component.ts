import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, OnDestroy, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { Venue, VenueActivity, VenueAssociation, VenueContact, VenueDependencies, VenueHireRate, VenueLayoutCapacity, VenuePhoto, VenueSpace } from '../../core/venues/venue.types';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { DetailListComponent } from '../../shared/ui/detail-list.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { VenueOperationsEditorComponent } from './venue-operations-editor.component';
import { VenueWriteDrawerComponent } from './venue-write-drawer.component';
import { VenueSpaceWriteDrawerComponent } from './venue-space-write-drawer.component';
import { venueActivityTimeline } from './venue-activity-presentation';
import { ToastService } from '../../shared/ui/toast.service';
import { canDispatchSpaceLifecycle, SpaceLifecycleAction } from './space-row-actions';

type VenueDetailTab = 'overview' | 'spaces' | 'facilities' | 'rates' | 'contacts' | 'photos' | 'activity';

@Component({ selector: 'app-venue-detail-page', standalone: true, imports: [CommonModule, RouterLink, AuditTimelineComponent, ConfirmationDialogComponent, DetailListComponent, StateMessageComponent, StatusBadgeComponent, VenueOperationsEditorComponent, VenueWriteDrawerComponent, VenueSpaceWriteDrawerComponent], templateUrl: './venue-detail-page.component.html', styleUrl: './venue-detail-page.component.css' })
export class VenueDetailPageComponent implements OnDestroy {
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')); readonly access = inject(StaffAccessService); private readonly service = inject(VenueService); private readonly media = inject(ProtectedMediaService); private readonly destroyRef = inject(DestroyRef); private readonly router = inject(Router); private readonly route = inject(ActivatedRoute);
  readonly venue = signal<Venue | null>(null); readonly spaces = signal<VenueSpace[]>([]); readonly layouts = signal<VenueLayoutCapacity[]>([]); readonly rates = signal<VenueHireRate[]>([]); readonly contacts = signal<VenueContact[]>([]); readonly photos = signal<VenuePhoto[]>([]); readonly photoSources = signal<Record<number, string>>({}); readonly associations = signal<VenueAssociation | null>(null); readonly activity = signal<VenueActivity[]>([]); readonly dependencies = signal<VenueDependencies | null>(null); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly lifecycleDialog = signal(false); readonly lifecycleAction = signal<'archive' | 'restore' | 'deactivate' | 'reactivate'>('deactivate'); readonly lifecycleReason = signal(''); readonly lifecycleBusy = signal(false); readonly editOpen = signal(false); readonly addSpaceOpen = signal(false); private readonly previewControllers = new Map<number, AbortController>(); private previewGeneration = 0;
  readonly activeTab = signal<VenueDetailTab>('overview');
  readonly spaceEditId = signal<number | null>(null); readonly spaceLifecycleTarget = signal<VenueSpace | null>(null); private readonly toast = inject(ToastService); private requestVersion = 0; private accessRecoveryPending = false;
  readonly tabs: Array<{ id: VenueDetailTab; label: string }> = [
    { id: 'overview', label: 'Overview' }, { id: 'spaces', label: 'Spaces' }, { id: 'facilities', label: 'Capacity & facilities' },
    { id: 'rates', label: 'Hire rates' }, { id: 'contacts', label: 'Contacts' }, { id: 'photos', label: 'Photos' }, { id: 'activity', label: 'Activity' },
  ];
  venueSaved(): void { this.editOpen.set(false); this.load(); }
  spaceSaved(): void { this.addSpaceOpen.set(false); this.spaceEditId.set(null); this.load(); }
  openSpaceEdit(space: VenueSpace): void { if (this.canManage() && this.venue()?.lifecycle_state !== 'ARCHIVED' && space.lifecycle_state !== 'ARCHIVED') this.spaceEditId.set(space.id); this.addSpaceOpen.set(true); }
  openSpaceLifecycle(space: VenueSpace, action: SpaceLifecycleAction): void { const allowed = canDispatchSpaceLifecycle(space, this.venue()?.lifecycle_state, action, this.canManage(), this.access.hasCapability('EVENTS_VENUE_ARCHIVE'), this.access.hasCapability('EVENTS_VENUE_RESTORE')); if (allowed) { this.spaceLifecycleTarget.set(space); this.lifecycleAction.set(action); this.lifecycleReason.set(''); this.lifecycleDialog.set(true); } }
  constructor() { const requested = this.route.snapshot.queryParamMap.get('tab') as VenueDetailTab | null; if (requested && this.tabs.some(tab => tab.id === requested)) this.activeTab.set(requested); effect(() => { const ready = this.access.status() === 'ready'; const canRead = ready && this.access.hasCapability('EVENTS_READ'); if (!canRead) { this.accessRecoveryPending = true; this.requestVersion += 1; this.venue.set(null); this.spaces.set([]); this.layouts.set([]); this.associations.set(null); this.activity.set([]); this.dependencies.set(null); this.loading.set(false); this.lifecycleDialog.set(false); this.editOpen.set(false); this.addSpaceOpen.set(false); this.error.set(ready ? 'You do not have permission to view this venue.' : null); } else if (this.accessRecoveryPending) { this.accessRecoveryPending = false; untracked(() => this.load()); } if (!this.canOpsRead()) this.clearProtectedPhotos(); if (!this.canContactRead()) this.contacts.set([]); if (!this.canManage()) this.lifecycleDialog.set(false); }); this.load(); }
  visibleTabs(): Array<{ id: VenueDetailTab; label: string }> { return this.tabs.filter(tab => tab.id === 'overview' || tab.id === 'spaces' || tab.id === 'activity' || (tab.id === 'contacts' ? this.canContactRead() : this.canOpsRead())); }
  selectTab(tab: VenueDetailTab): void { if (this.visibleTabs().some(item => item.id === tab)) { this.activeTab.set(tab); void this.router.navigate([], { queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true }); } }
  countryName(code: string): string { return ({ GB: 'United Kingdom', IE: 'Ireland', US: 'United States', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', ZA: 'South Africa', MW: 'Malawi', DE: 'Germany', FR: 'France', ES: 'Spain', IT: 'Italy', NL: 'Netherlands', AE: 'United Arab Emirates' } as Record<string, string>)[code] || code; }
  officialWebsiteUrl(value: string | null | undefined): string | null { const candidate = value?.trim(); if (!candidate || !/^https?:\/\//i.test(candidate)) return null; try { return new URL(candidate).toString(); } catch { return null; } }
  coverPhoto(): VenuePhoto | null { return this.photos().find(photo => photo.is_cover && photo.is_active) || null; }
  canManage = () => this.access.hasCapability('EVENTS_VENUE_MANAGE'); canOpsRead = () => this.access.hasCapability('EVENTS_READ') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ'); canContactRead = () => this.access.hasCapability('EVENTS_VENUE_CONTACT_READ'); canPhoto = () => this.canOpsRead();
  load(): void { if (!this.access.hasCapability('EVENTS_READ') || this.access.status() !== 'ready') { this.loading.set(false); return; } const version = ++this.requestVersion; this.loading.set(true); this.error.set(null); const current = () => version === this.requestVersion && this.access.status() === 'ready' && this.access.hasCapability('EVENTS_READ'); this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: v => { if (!current()) return; this.venue.set(v); this.loading.set(false); this.service.spaces(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current()) this.spaces.set(x); }); this.service.layouts(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current()) this.layouts.set(x); }); this.service.associations(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current()) this.associations.set(x); }); this.service.activity(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current()) this.activity.set(x); }); this.service.dependencies(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current()) this.dependencies.set(x); }); if (this.canOpsRead()) { this.service.rates(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current() && this.canOpsRead()) this.rates.set(x); }); this.service.photos(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: x => { if (current() && this.canOpsRead()) { this.photos.set(x); this.loadPhotoPreviews(x); } }, error: () => { if (current()) this.photos.set([]); } }); } if (this.canContactRead()) this.service.contacts(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => { if (current() && this.canContactRead()) this.contacts.set(x); }); }, error: () => { if (!current()) return; this.error.set('Venue could not be loaded.'); this.loading.set(false); } }); }
  openLifecycle(action: 'archive' | 'restore' | 'deactivate' | 'reactivate'): void { const allowed = action === 'archive' ? this.access.hasCapability('EVENTS_VENUE_ARCHIVE') : action === 'restore' ? this.access.hasCapability('EVENTS_VENUE_RESTORE') : this.canManage(); const state = this.venue()?.lifecycle_state; if (allowed && ((action === 'restore' && state === 'ARCHIVED') || (action !== 'restore' && state !== 'ARCHIVED'))) { this.spaceLifecycleTarget.set(null); this.lifecycleAction.set(action); this.lifecycleReason.set(''); this.lifecycleDialog.set(true); } }
  confirmLifecycle(): void {
    const action = this.lifecycleAction();
    const target = this.spaceLifecycleTarget();
    const allowed = action === 'archive' ? this.access.hasCapability('EVENTS_VENUE_ARCHIVE') : action === 'restore' ? this.access.hasCapability('EVENTS_VENUE_RESTORE') : this.canManage();
    const reason = this.lifecycleReason().trim();
    if (!allowed || !reason || this.lifecycleBusy()) return;
    this.lifecycleBusy.set(true);
    if (target) {
      this.service.spaceLifecycle(this.id, target.id, action, reason).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => this.finishSpaceLifecycle(action), error: () => this.lifecycleFailed(),
      });
      return;
    }
    this.service.lifecycle(this.id, action, reason).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.venue.set(value); this.finishLifecycle(); }, error: () => this.lifecycleFailed(),
    });
  }
  private finishSpaceLifecycle(action: string): void { this.toast.success(`Space ${action === 'archive' ? 'archived' : action === 'restore' || action === 'reactivate' ? 'restored' : 'deactivated'}`); this.finishLifecycle(); }
  private finishLifecycle(): void { this.lifecycleBusy.set(false); this.lifecycleDialog.set(false); this.lifecycleReason.set(''); this.spaceLifecycleTarget.set(null); this.load(); }
  private lifecycleFailed(): void { this.lifecycleBusy.set(false); this.error.set('The lifecycle change could not be completed.'); this.toast.error('Lifecycle update failed'); }
  updateLifecycleReason(value: string): void { this.lifecycleReason.set(value); }
  googleMapsUrl(): string | null { const v = this.venue(); if (!v) return null; const query = v.latitude !== null && v.latitude !== undefined && v.longitude !== null && v.longitude !== undefined ? `${v.latitude},${v.longitude}` : [v.address_line_1, v.address_line_2, v.town, v.postcode, v.country_code].filter(Boolean).join(', '); return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null; }
  cancelLifecycle(): void { if (!this.lifecycleBusy()) { this.lifecycleDialog.set(false); this.spaceLifecycleTarget.set(null); } }
  timeline(): AuditTimelineEvent[] { return this.access.hasCapability('EVENTS_READ') ? this.activity().map(venueActivityTimeline) : []; }
  photoUrl(photo: VenuePhoto): string { return this.photoSources()[photo.id] || ''; }
  private loadPhotoPreviews(photos: VenuePhoto[]): void { const generation = ++this.previewGeneration; photos.filter(photo => photo.is_active).forEach(photo => { if (this.photoSources()[photo.id]) return; const controller = new AbortController(); this.previewControllers.set(photo.id, controller); this.media.load$(this.service.photoAccessUrl(this.id, photo.id), this.service.photoPreviewUrl(this.id, photo.id), controller.signal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: bytes => { if (generation !== this.previewGeneration || !this.canOpsRead()) return; const url = URL.createObjectURL(new Blob([bytes], { type: photo.mime_type || 'image/jpeg' })); this.photoSources.update(values => ({ ...values, [photo.id]: url })); }, error: () => undefined }); }); }
  private clearProtectedPhotos(): void { this.previewGeneration++; this.previewControllers.forEach(controller => controller.abort()); this.previewControllers.clear(); Object.values(this.photoSources()).forEach(url => URL.revokeObjectURL(url)); this.photoSources.set({}); this.photos.set([]); this.rates.set([]); }
  ngOnDestroy(): void { this.clearProtectedPhotos(); }
}
