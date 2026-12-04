import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { Venue, VenueActivity, VenueAssociation, VenueContact, VenueHireRate, VenueLayoutCapacity, VenuePhoto, VenueSpace } from '../../core/venues/venue.types';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { DetailListComponent } from '../../shared/ui/detail-list.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { VenueOperationsEditorComponent } from './venue-operations-editor.component';

@Component({ selector: 'app-venue-detail-page', imports: [CommonModule, RouterLink, AuditTimelineComponent, ConfirmationDialogComponent, DetailListComponent, StateMessageComponent, StatusBadgeComponent, VenueOperationsEditorComponent], templateUrl: './venue-detail-page.component.html', styleUrl: './venue-detail-page.component.css' })
export class VenueDetailPageComponent {
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')); readonly access = inject(StaffAccessService); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef);
  readonly venue = signal<Venue | null>(null); readonly spaces = signal<VenueSpace[]>([]); readonly layouts = signal<VenueLayoutCapacity[]>([]); readonly rates = signal<VenueHireRate[]>([]); readonly contacts = signal<VenueContact[]>([]); readonly photos = signal<VenuePhoto[]>([]); readonly associations = signal<VenueAssociation | null>(null); readonly activity = signal<VenueActivity[]>([]); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly lifecycleDialog = signal(false); readonly lifecycleAction = signal<'archive' | 'restore' | 'deactivate' | 'reactivate'>('deactivate'); readonly lifecycleBusy = signal(false);
  constructor() { this.load(); }
  canManage = () => this.access.hasCapability('EVENTS_VENUE_MANAGE'); canOpsRead = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ'); canContactRead = () => this.access.hasCapability('EVENTS_VENUE_CONTACT_READ'); canPhoto = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  load(): void { this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: v => { this.venue.set(v); this.loading.set(false); this.service.spaces(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.spaces.set(x)); this.service.layouts(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.layouts.set(x)); this.service.associations(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.associations.set(x)); this.service.activity(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.activity.set(x)); if (this.canOpsRead()) { this.service.rates(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.rates.set(x)); this.service.photos(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.photos.set(x)); } if (this.canContactRead()) this.service.contacts(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(x => this.contacts.set(x)); }, error: () => { this.error.set('Venue could not be loaded.'); this.loading.set(false); } }); }
  openLifecycle(action: 'archive' | 'restore' | 'deactivate' | 'reactivate'): void { this.lifecycleAction.set(action); this.lifecycleDialog.set(true); }
  confirmLifecycle(): void { this.lifecycleBusy.set(true); this.service.lifecycle(this.id, this.lifecycleAction(), 'Staff lifecycle update').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: v => { this.venue.set(v); this.lifecycleBusy.set(false); this.lifecycleDialog.set(false); }, error: () => this.lifecycleBusy.set(false) }); }
  cancelLifecycle(): void { if (!this.lifecycleBusy()) this.lifecycleDialog.set(false); }
  timeline(): AuditTimelineEvent[] { return this.activity().map(item => ({ id: item.id, event_type: item.metadata?.operation || item.action, title: item.metadata?.operation || item.action, occurred_at: item.occurred_at, actor: item.actor_id ? `Staff ${item.actor_id}` : 'Staff', outcome: item.metadata?.outcome || null, reason: item.metadata?.reason_provided ? 'Reason recorded' : null, changes: Object.keys(item.changes || {}).map(label => ({ label })) } as AuditTimelineEvent)); }
  photoUrl(photo: VenuePhoto): string { return this.service.photoPreviewUrl(this.id, photo.id); }
}
