import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenueService } from '../../core/venues/venue.service';
import { VenueSpace } from '../../core/venues/venue.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { DetailListComponent } from '../../shared/ui/detail-list.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { VenueOperationsEditorComponent } from './venue-operations-editor.component';

@Component({ selector: 'app-venue-space-detail-page', imports: [CommonModule, RouterLink, ConfirmationDialogComponent, DetailListComponent, StateMessageComponent, StatusBadgeComponent, VenueOperationsEditorComponent], templateUrl: './venue-space-detail-page.component.html', styleUrl: './venue-space-detail-page.component.css' })
export class VenueSpaceDetailPageComponent { readonly venueId = Number(inject(ActivatedRoute).snapshot.paramMap.get('venueId')); readonly spaceId = Number(inject(ActivatedRoute).snapshot.paramMap.get('spaceId')); readonly access = inject(StaffAccessService); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef); readonly space = signal<VenueSpace | null>(null); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly lifecycleDialog = signal(false); readonly lifecycleBusy = signal(false); constructor() { this.load(); } load(): void { this.service.spaces(this.venueId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => { this.space.set(values.find(item => item.id === this.spaceId) || null); this.loading.set(false); }, error: () => { this.error.set('Space could not be loaded.'); this.loading.set(false); } }); } confirmLifecycle(): void { this.lifecycleBusy.set(true); this.service.spaceLifecycle(this.venueId, this.spaceId, this.space()?.lifecycle_state === 'ACTIVE' ? 'deactivate' : 'reactivate', 'Staff lifecycle update').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.space.set(value); this.lifecycleDialog.set(false); this.lifecycleBusy.set(false); }, error: () => this.lifecycleBusy.set(false) }); } }
