import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, HostListener, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { VenueService } from '../../core/venues/venue.service';
import { LifecycleState } from '../../core/venues/venue.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { HttpErrorResponse } from '@angular/common/http';
import { buildSpacePayload, buildSpaceUpdatePayload, spaceFormValueFromRecord, SpaceFormValue } from '../../core/venues/venue-payload';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';

@Component({ selector: 'app-venue-space-write-page', standalone: true, imports: [CommonModule, ReactiveFormsModule, ConfirmationDialogComponent, FieldErrorComponent], templateUrl: './venue-space-write-page.component.html', styleUrl: './venue-space-write-page.component.css' })
export class VenueSpaceWritePageComponent {
  private readonly fb = inject(FormBuilder); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly service = inject(VenueService); private readonly destroyRef = inject(DestroyRef);
  private originalFormValue: SpaceFormValue | null = null;
  readonly access = inject(StaffAccessService); readonly venueId = Number(this.route.snapshot.paramMap.get('venueId')); readonly spaceId = Number(this.route.snapshot.paramMap.get('spaceId')) || null; readonly loading = signal(!!this.spaceId); readonly parentLoading = signal(true); readonly saving = signal(false); readonly error = signal<string | null>(null); readonly fieldErrors = signal<Record<string, string>>({}); readonly venueLifecycle = signal<LifecycleState | null>(null); readonly spaceLifecycle = signal<LifecycleState | null>(null); readonly discardOpen = signal(false);
  readonly drawer = input(false); readonly venueIdOverride = input<number | null>(null); readonly spaceIdOverride = input<number | null>(null); readonly cancelled = output<void>(); readonly saved = output<void>();
  readonly form = this.fb.nonNullable.group({ name: ['', Validators.required], code: [''], floor: [''], room_number: [''], maximum_capacity: [null as number | null], description: [''], accessibility_information: [''], arrival_instructions: [''], restricted_arrival_instructions: [''], internal_notes: [''] });
  constructor() { effect(() => { this.redactUnavailableFields(); }); (Object.entries(this.form.controls) as [string, AbstractControl][]).forEach(([name, control]) => control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { clearApiValidationError(control); this.fieldErrors.update(errors => { const next = { ...errors }; delete next[name]; return next; }); })); const parentId = this.venueIdOverride() ?? this.venueId; const itemId = this.spaceIdOverride() ?? this.spaceId; this.service.get(parentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: venue => { this.venueLifecycle.set(venue.lifecycle_state); this.parentLoading.set(false); }, error: () => { this.parentLoading.set(false); this.error.set('The parent Venue could not be loaded.'); } }); if (itemId) this.service.spaces(parentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: spaces => { const item = spaces.find(space => space.id === itemId); if (item) { this.spaceLifecycle.set(item.lifecycle_state); this.originalFormValue = spaceFormValueFromRecord(item); this.form.patchValue(this.originalFormValue); this.redactUnavailableFields(); } this.loading.set(false); }, error: () => { this.error.set('Space could not be loaded.'); this.loading.set(false); } }); else this.loading.set(false); }
  canOps = () => this.access.hasCapability('EVENTS_VENUE_OPERATIONS_MANAGE') && this.access.hasCapability('EVENTS_VENUE_OPERATIONS_READ');
  canRestricted = () => this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_MANAGE') && this.access.hasCapability('EVENTS_LOCATION_RESTRICTED_READ');
  editing(): boolean { return (this.spaceIdOverride() ?? this.spaceId) !== null; }
  canWrite = () => this.access.hasCapability('EVENTS_VENUE_MANAGE') && this.venueLifecycle() !== null && this.venueLifecycle() !== 'ARCHIVED' && this.spaceLifecycle() !== 'ARCHIVED';
  canSubmit(): boolean {
    if (this.saving() || this.loading() || this.parentLoading() || this.form.pending || this.form.invalid || !this.canWrite()) return false;
    return !this.editing() || (this.originalFormValue !== null && Object.keys(buildSpaceUpdatePayload(this.form.getRawValue(), this.originalFormValue, this.canOps(), this.canRestricted())).length > 0);
  }
  submit(): void { this.clearErrors(); if (this.form.invalid || !this.canWrite()) { this.form.markAllAsTouched(); return; } if (this.saving()) return; this.saving.set(true); const parentId = this.venueIdOverride() ?? this.venueId; const itemId = this.spaceIdOverride() ?? this.spaceId; const raw = this.form.getRawValue(); const full = buildSpacePayload(raw, this.canOps(), this.canRestricted()); const value = itemId && this.originalFormValue ? buildSpaceUpdatePayload(raw, this.originalFormValue, this.canOps(), this.canRestricted()) : full; if (itemId && Object.keys(value).length === 0) { this.form.markAsPristine(); this.saving.set(false); if (this.drawer()) this.saved.emit(); else void this.router.navigate(['/venues', parentId]); return; } const request = itemId ? this.service.updateSpace(parentId, itemId, value) : this.service.createSpace(parentId, value); request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: saved => { if (itemId) this.originalFormValue = spaceFormValueFromRecord(saved); this.form.markAsPristine(); this.saving.set(false); if (this.drawer()) this.saved.emit(); else void this.router.navigate(['/venues', parentId]); }, error: (error: HttpErrorResponse) => { this.showValidationErrors(error); this.saving.set(false); } }); }
  private redactUnavailableFields(): void { const baseline = this.originalFormValue ? { ...this.originalFormValue } : null; if (!this.canOps()) { this.form.controls.internal_notes.setValue(''); if (baseline) baseline.internal_notes = ''; } if (!this.canRestricted()) { this.form.controls.restricted_arrival_instructions.setValue(''); if (baseline) baseline.restricted_arrival_instructions = ''; } if (baseline) this.originalFormValue = baseline; }
  clearErrors(): void { this.error.set(null); clearApiValidationErrors(this.form); this.fieldErrors.set({}); }
  private showValidationErrors(error: HttpErrorResponse): void { const parsed = parseApiValidationError(error); const unmapped = applyApiValidationErrors(this.form, parsed); this.fieldErrors.set(parsed.fields); const message = parsed.summary ?? (Object.keys(parsed.fields).length ? 'Space could not be saved. Review the highlighted fields and try again.' : parsed.message); this.error.set(unmapped.length ? `${message} ${unmapped.join(' ')}` : message); }
  hasUnsavedEdits(): boolean { return this.form.dirty; }
  requestCancel(): void { if (this.drawer()) { this.cancelled.emit(); return; } if (this.form.dirty) this.discardOpen.set(true); else void this.router.navigate(['/venues', this.venueId]); }
  confirmDiscard(): void { this.discardOpen.set(false); if (this.drawer()) this.cancelled.emit(); else void this.router.navigate(['/venues', this.venueId]); }
  continueEditing(): void { this.discardOpen.set(false); }
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent): void { if (this.form.dirty && !this.saving()) { event.preventDefault(); event.returnValue = ''; } }
}
