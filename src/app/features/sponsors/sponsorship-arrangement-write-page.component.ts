import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ArrangementScope, SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-sponsorship-arrangement-write-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './sponsorship-arrangement-write-page.component.html',
  styleUrl: './sponsorship-arrangement-write-page.component.css',
})
export class SponsorshipArrangementWritePageComponent {
  private readonly service = inject(SponsorsService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly editing = this.id !== null;
  readonly loading = signal(this.editing);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly item = signal<SponsorshipArrangement | null>(null);
  readonly form = this.fb.nonNullable.group({
    sponsor_id: [0, [Validators.required, Validators.min(1)]], scope: ['ORGANIZATION_WIDE' as ArrangementScope, Validators.required],
    event_id: [''], event_series_id: [''], contribution_type: ['NON_FINANCIAL' as 'FINANCIAL' | 'NON_FINANCIAL' | 'MIXED'],
    agreement_summary: [''], agreement_date: [''], agreed_amount: [''], received_amount: ['0'], payment_due_date: [''], start_date: [''], end_date: [''],
  });

  constructor() { if (this.id !== null) this.load(); }

  load(): void {
    if (!this.id) return;
    this.service.arrangement(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { this.item.set(item); this.loading.set(false); this.form.patchValue({ sponsor_id: item.sponsor_id, scope: item.scope, event_id: item.target.type === 'EVENT' ? String(item.target.id ?? '') : '', event_series_id: item.target.type === 'EVENT_SERIES' ? String(item.target.id ?? '') : '', contribution_type: item.contribution_type, agreement_summary: item.agreement_summary, agreement_date: item.agreement_date ?? '', agreed_amount: item.agreed_amount ?? '', received_amount: item.received_amount ?? '0', payment_due_date: item.payment_due_date ?? '', start_date: item.start_date ?? '', end_date: item.end_date ?? '' }); },
      error: () => { this.loading.set(false); this.error.set('The arrangement could not be loaded.'); },
    });
  }

  submit(): void {
    if (!this.access.hasCapability('EVENTS_READ') || !this.canManage() || this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    const payload = this.payload(); this.saving.set(true); this.error.set(null);
    const request = this.editing && this.id !== null ? this.service.updateArrangement(this.id, { ...payload, expected_revision: this.item()?.revision }) : this.service.createArrangement(payload);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { this.saving.set(false); this.toast.success(this.editing ? 'Arrangement updated' : 'Arrangement created'); this.router.navigate(['/sponsorship-arrangements', item.id]); },
      error: (error: HttpErrorResponse) => { this.saving.set(false); this.error.set(parseApiValidationError(error).summary ?? 'The arrangement could not be saved. Refresh and try again.'); },
    });
  }

  canManage(): boolean { return !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'); }
  isScope(scope: ArrangementScope): boolean { return this.form.controls.scope.value === scope; }
  private payload(): Record<string, unknown> {
    const value = this.form.getRawValue(); const payload: Record<string, unknown> = {
      scope: value.scope, contribution_type: value.contribution_type, agreement_summary: value.agreement_summary,
      agreement_date: value.agreement_date || null, agreed_amount: value.agreed_amount || null, received_amount: value.received_amount || '0',
      payment_due_date: value.payment_due_date || null, start_date: value.start_date || null, end_date: value.end_date || null,
    };
    if (!this.editing) payload['sponsor_id'] = value['sponsor_id'];
    if (value.scope === 'EVENT') payload['event_id'] = Number(value['event_id']);
    if (value.scope === 'EVENT_SERIES') payload['event_series_id'] = Number(value['event_series_id']);
    return payload;
  }
}
