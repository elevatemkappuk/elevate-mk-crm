import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StaffManagementService, StaffOnboardingValidationRequest } from '../../core/staff-management/staff-management.service';
import { StaffOnboardingRoleOption, StaffOnboardingValidationResponse, StaffRoleCode } from '../../core/staff-management/staff-management.types';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';
import { PersonFormComponent, PersonFormSubmission } from '../people/person-form.component';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';

@Component({
  selector: 'app-staff-onboarding-drawer',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, StateMessageComponent, PersonFormComponent],
  templateUrl: './staff-onboarding-drawer.component.html',
  styleUrl: './staff-onboarding-drawer.component.css',
})
export class StaffOnboardingDrawerComponent {
  private readonly service = inject(StaffManagementService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  readonly closed = output<void>();
  readonly completed = output<StaffRoleCode>();
  readonly roles = signal<StaffOnboardingRoleOption[]>([]);
  readonly result = signal<StaffOnboardingValidationResponse | null>(null);
  readonly loadingRoles = signal(true);
  readonly validating = signal(false);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly error = signal<string | null>(null);
  readonly newPerson = signal<PersonFormSubmission['person'] | null>(null);
  readonly personEdited = signal(false);
  readonly personForm = viewChild(PersonFormComponent);
  readonly form = this.fb.nonNullable.group({
    role_code: ['CRM_VIEWER' as StaffRoleCode, Validators.required],
    reason: ['', [Validators.maxLength(4000)]],
  });
  readonly busy = computed(() => this.loadingRoles() || this.validating() || this.submitting());
  readonly dirty = computed(() => this.form.dirty || this.personEdited() || !!this.newPerson());

  constructor() {
    this.form.controls.role_code.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.updateReasonValidators());
    (Object.values(this.form.controls) as AbstractControl[]).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => clearApiValidationError(control)));
    this.updateReasonValidators();
    this.service.onboardingRoles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.roles.set(response.results); this.loadingRoles.set(false); },
      error: () => { this.error.set('Onboarding roles could not be loaded.'); this.loadingRoles.set(false); },
    });
  }

  isAdministratorSelected(): boolean { return this.form.controls.role_code.value === 'CRM_ADMIN'; }
  private updateReasonValidators(): void {
    const validators = this.isAdministratorSelected() ? [Validators.required, Validators.maxLength(4000)] : [Validators.maxLength(4000)];
    this.form.controls.reason.setValidators(validators);
    this.form.controls.reason.updateValueAndValidity({ emitEvent: false });
  }

  captureNewPerson(submission: PersonFormSubmission): void { this.newPerson.set(submission.person); }
  personChanged(): void { this.personEdited.set(true); this.newPerson.set(null); this.result.set(null); }

  private buildPayload(): StaffOnboardingValidationRequest | null {
    const person = this.newPerson();
    if (!person?.primary_email) return null;
    const { primary_email: email, ...personFields } = person;
    return { ...this.form.getRawValue(), ...personFields, email };
  }

  validate(): void {
    this.personForm()?.submit();
    const payload = this.buildPayload();
    if (this.validating() || this.form.invalid || !payload) {
      this.form.markAllAsTouched(); return;
    }
    this.validating.set(true); this.error.set(null); this.result.set(null);
    this.service.validateOnboarding(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.result.set(response); this.validating.set(false);
        if (response.eligible) this.completeSubmission(payload);
      },
      error: error => { this.applyValidationError(error, 'Onboarding validation could not be completed.'); this.validating.set(false); },
    });
  }

  roleLabel(code: string | null | undefined): string { return staffRoleLabel(code); }

  submit(): void {
    const validation = this.result();
    if (!validation?.eligible || this.submitting()) return;
    const payload = this.buildPayload();
    if (!payload) return;
    this.completeSubmission(payload);
  }

  private completeSubmission(payload: StaffOnboardingValidationRequest): void {
    if (this.submitting()) return;
    this.submitting.set(true); this.error.set(null);
    this.service.submitOnboarding(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        const role = payload.role_code as StaffRoleCode;
        this.submitting.set(false);
        this.toast.success(
          role === 'CRM_ADMIN' ? 'Approval requested' : 'Invitation queued',
          role === 'CRM_ADMIN'
            ? 'The Administrator access request has been submitted for independent approval.'
            : 'The staff account has been created and the invitation email has been queued.',
        );
        this.resetOnboardingState();
        this.completed.emit(role);
        this.closed.emit();
      },
      error: error => { this.applyValidationError(error, 'The invitation could not be created. Revalidate the current identity and try again.'); this.submitting.set(false); },
    });
  }

  private resetOnboardingState(): void {
    this.form.reset({ role_code: 'CRM_VIEWER', reason: '' });
    this.updateReasonValidators();
    this.result.set(null);
    this.submitted.set(false);
    this.error.set(null);
    this.newPerson.set(null);
    this.personEdited.set(false);
  }

  private applyValidationError(error: unknown, fallback: string): void {
    const parsed = parseApiValidationError(error);
    const unmapped = applyApiValidationErrors(this.form, parsed);
    const personForm = this.personForm()?.form;
    if (personForm) applyApiValidationErrors(personForm, parsed, { email: 'primary_email' });
    if (parsed.kind === 'permission') {
      personForm?.patchValue({ primary_email: '', mobile: '' }, { emitEvent: false });
      if (personForm) clearApiValidationErrors(personForm);
    }
    this.error.set(unmapped.length ? `${parsed.summary ?? fallback} ${unmapped.join(' ')}` : parsed.summary ?? (Object.keys(parsed.fields).length ? fallback : parsed.message));
  }

  close(): void { if (!this.busy()) this.closed.emit(); }
}
