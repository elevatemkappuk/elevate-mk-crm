import { Component, DestroyRef, effect, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { VenueService } from '../../core/venues/venue.service';
import { LifecycleState } from '../../core/venues/venue.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';

@Component({ selector: 'app-venue-space-write-page', imports: [ReactiveFormsModule, ConfirmationDialogComponent], templateUrl: './venue-space-write-page.component.html', styleUrl: './venue-space-write-page.component.css' })
export class VenueSpaceWritePageComponent {
  private readonly fb = inject(FormBuilder); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService); readonly venueId = Number(this.route.snapshot.paramMap.get('venueId')); readonly spaceId = Number(this.route.snapshot.paramMap.get('spaceId')) || null; readonly loading = signal(!!this.spaceId); readonly saving = signal(false); readonly error = signal<string | null>(null); readonly venueLifecycle = signal<LifecycleState>('ACTIVE'); readonly spaceLifecycle = signal<LifecycleState | null>(null); readonly discardOpen = signal(false);
  readonly form = this.fb.nonNullable.group({ name: ['', Validators.required], code: [''], floor: [''], room_number: [''], maximum_capacity: [null as number | null], description: [''], accessibility_information: [''], arrival_instructions: [''], restricted_arrival_instructions: [''], internal_notes: [''] });
  constructor() { effect(() => { if (!this.canOps()) this.form.controls.internal_notes.setValue(''); if (!this.canRestricted()) this.form.controls.restricted_arrival_instructions.setValue(''); }); this.service.get(this.venueId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: venue => this.venueLifecycle.set(venue.lifecycle_state) }); if (this.spaceId) this.service.spaces(this.venueId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: spaces => { const item = spaces.find(space => space.id === this.spaceId); if (item) { this.spaceLifecycle.set(item.lifecycle_state); this.form.patchValue(Object.fromEntries(Object.entries(item).map(([key, value]) => [key, value ?? ''])) as Partial<Record<string, string | number>>); } this.loading.set(false); }, error: () => { this.error.set('Space could not be loaded.'); this.loading.set(false); } }); }
  canOps = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_MANAGE') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  canRestricted = () => this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE') && this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ');
  canWrite = () => this.access.hasCapability('EVENTS_VENUE_MANAGE') && this.venueLifecycle() !== 'ARCHIVED' && this.spaceLifecycle() !== 'ARCHIVED';
  submit(): void { if (this.form.invalid || !this.canWrite()) { this.form.markAllAsTouched(); return; } this.saving.set(true); const raw = this.form.getRawValue(); const value = { name: raw.name.trim(), code: raw.code.trim(), floor: raw.floor.trim(), room_number: raw.room_number.trim(), maximum_capacity: raw.maximum_capacity, description: raw.description, accessibility_information: raw.accessibility_information, arrival_instructions: raw.arrival_instructions, restricted_arrival_instructions: this.canRestricted() ? raw.restricted_arrival_instructions : undefined, internal_notes: this.canOps() ? raw.internal_notes : undefined }; const request = this.spaceId ? this.service.updateSpace(this.venueId, this.spaceId, value) : this.service.createSpace(this.venueId, value); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.form.markAsPristine(); void this.router.navigate(['/venues', this.venueId]); }, error: () => { this.error.set('Space could not be saved.'); this.saving.set(false); } }); }
  requestCancel(): void { if (this.form.dirty) this.discardOpen.set(true); else void this.router.navigate(['/venues', this.venueId]); }
  confirmDiscard(): void { this.discardOpen.set(false); void this.router.navigate(['/venues', this.venueId]); }
  continueEditing(): void { this.discardOpen.set(false); }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent): void { if (this.form.dirty && !this.saving()) { event.preventDefault(); event.returnValue = ''; } }
}
