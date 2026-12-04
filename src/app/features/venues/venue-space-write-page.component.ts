import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, HostListener, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { VenueService } from '../../core/venues/venue.service';
import { LifecycleState } from '../../core/venues/venue.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { HttpErrorResponse } from '@angular/common/http';
import { buildSpacePayload } from '../../core/venues/venue-payload';

@Component({ selector: 'app-venue-space-write-page', standalone: true, imports: [CommonModule, ReactiveFormsModule, ConfirmationDialogComponent], templateUrl: './venue-space-write-page.component.html', styleUrl: './venue-space-write-page.component.css' })
export class VenueSpaceWritePageComponent {
  private readonly fb = inject(FormBuilder); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService); readonly venueId = Number(this.route.snapshot.paramMap.get('venueId')); readonly spaceId = Number(this.route.snapshot.paramMap.get('spaceId')) || null; readonly loading = signal(!!this.spaceId); readonly saving = signal(false); readonly error = signal<string | null>(null); readonly fieldErrors = signal<Record<string, string>>({}); readonly venueLifecycle = signal<LifecycleState>('ACTIVE'); readonly spaceLifecycle = signal<LifecycleState | null>(null); readonly discardOpen = signal(false);
  readonly drawer = input(false); readonly venueIdOverride = input<number | null>(null); readonly spaceIdOverride = input<number | null>(null); readonly cancelled = output<void>(); readonly saved = output<void>();
  readonly form = this.fb.nonNullable.group({ name: ['', Validators.required], code: [''], floor: [''], room_number: [''], maximum_capacity: [null as number | null], description: [''], accessibility_information: [''], arrival_instructions: [''], restricted_arrival_instructions: [''], internal_notes: [''] });
  constructor() { effect(() => { if (!this.canOps()) this.form.controls.internal_notes.setValue(''); if (!this.canRestricted()) this.form.controls.restricted_arrival_instructions.setValue(''); }); this.service.get(this.venueIdOverride() ?? this.venueId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: venue => this.venueLifecycle.set(venue.lifecycle_state) }); const parentId = this.venueIdOverride() ?? this.venueId; const itemId = this.spaceIdOverride() ?? this.spaceId; if (itemId) this.service.spaces(parentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: spaces => { const item = spaces.find(space => space.id === itemId); if (item) { this.spaceLifecycle.set(item.lifecycle_state); this.form.patchValue(Object.fromEntries(Object.entries(item).map(([key, value]) => [key, value ?? ''])) as Partial<Record<string, string | number>>); } this.loading.set(false); }, error: () => { this.error.set('Space could not be loaded.'); this.loading.set(false); } }); else this.loading.set(false); }
  canOps = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_MANAGE') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  canRestricted = () => this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE') && this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ');
  editing(): boolean { return (this.spaceIdOverride() ?? this.spaceId) !== null; }
  canWrite = () => this.access.hasCapability('EVENTS_VENUE_MANAGE') && this.venueLifecycle() !== 'ARCHIVED' && this.spaceLifecycle() !== 'ARCHIVED';
  submit(): void { this.clearErrors(); if (this.form.invalid || !this.canWrite()) { this.form.markAllAsTouched(); return; } if (this.saving()) return; this.saving.set(true); const parentId = this.venueIdOverride() ?? this.venueId; const itemId = this.spaceIdOverride() ?? this.spaceId; const value = buildSpacePayload(this.form.getRawValue(), this.canOps(), this.canRestricted()); const request = itemId ? this.service.updateSpace(parentId, itemId, value) : this.service.createSpace(parentId, value); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.form.markAsPristine(); this.saving.set(false); if (this.drawer()) this.saved.emit(); else void this.router.navigate(['/venues', parentId]); }, error: (error: HttpErrorResponse) => { this.showValidationErrors(error); this.saving.set(false); } }); }
  clearErrors(): void { this.error.set(null); this.fieldErrors.set({}); }
  private showValidationErrors(error: HttpErrorResponse): void { const payload = error.error && typeof error.error === 'object' ? error.error as Record<string, unknown> : {}; const fields: Record<string, string> = {}; Object.entries(payload).forEach(([field, value]) => { if (Array.isArray(value) && typeof value[0] === 'string') fields[field] = value[0]; else if (typeof value === 'string') fields[field] = value; }); this.fieldErrors.set(fields); this.error.set(Object.keys(fields).length ? `Space could not be saved. ${Object.values(fields).join(' ')}` : 'Space could not be saved. Review the form and try again.'); }
  hasUnsavedEdits(): boolean { return this.form.dirty; }
  requestCancel(): void { if (this.drawer()) { this.cancelled.emit(); return; } if (this.form.dirty) this.discardOpen.set(true); else void this.router.navigate(['/venues', this.venueId]); }
  confirmDiscard(): void { this.discardOpen.set(false); if (this.drawer()) this.cancelled.emit(); else void this.router.navigate(['/venues', this.venueId]); }
  continueEditing(): void { this.discardOpen.set(false); }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent): void { if (this.form.dirty && !this.saving()) { event.preventDefault(); event.returnValue = ''; } }
}
