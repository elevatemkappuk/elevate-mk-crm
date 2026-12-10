import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { switchMap, throwError } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../core/auth/auth.service';
import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { AuthPageShellComponent } from '../auth/auth-page-shell.component';
import { AuthPasswordVisibilityComponent } from '../auth/auth-password-visibility.component';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';
import { applyApiValidationErrors, clearApiValidationError, parseApiValidationError } from '../../core/http/api-validation';

@Component({
  selector: 'app-staff-invitation-accept-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthPageShellComponent, AuthPasswordVisibilityComponent, FieldErrorComponent],
  templateUrl: './staff-invitation-accept-page.component.html',
  styleUrl: './staff-invitation-accept-page.component.css',
})
export class StaffInvitationAcceptPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(StaffManagementService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<'loading' | 'ready' | 'done' | 'error'>('loading');
  readonly message = signal('Checking invitation…');
  readonly detail = signal<{ display_name: string; login_email: string | null; role_code: string | null; expires_at: string; existing_account: boolean } | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm_password: ['', Validators.required],
  });
  private invitation = '';
  private token = '';

  constructor() {
    Object.values(this.form.controls).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => clearApiValidationError(control)));
    this.route.queryParamMap.pipe(
      takeUntilDestroyed(this.destroyRef),
      switchMap(params => {
        this.invitation = params.get('invitation') ?? '';
        this.token = params.get('token') ?? '';
        this.state.set('loading');
        this.errorMessage.set(null);
        this.detail.set(null);
        if (!this.invitation || !this.token) return throwError(() => new Error('Missing invitation credentials'));
        return this.http.inspectInvitation(this.invitation, this.token);
      }),
    ).subscribe({
      next: value => {
        this.detail.set(value);
        this.state.set('ready');
        this.message.set(value.existing_account ? 'Sign in with the invited account, then accept this invitation.' : 'Choose a password to activate your Elevate MK staff account.');
      },
      error: (error: HttpErrorResponse) => {
        this.state.set('error');
        this.errorMessage.set(error.status >= 500 ? 'The invitation service is temporarily unavailable. Please try again.' : 'This invitation is invalid, expired, cancelled or unavailable.');
        this.message.set('We could not verify this invitation.');
      },
    });
  }

  roleLabel(): string { return staffRoleLabel(this.detail()?.role_code ?? null); }
  expiryLabel(): string { const expiresAt = this.detail()?.expires_at; return expiresAt ? new Date(expiresAt).toLocaleString() : 'Unavailable'; }
  mismatch(): boolean { const values = this.form.getRawValue(); return !!values.password && !!values.confirm_password && values.password !== values.confirm_password; }
  showMismatch(): boolean { return this.mismatch() && (this.submitted() || this.form.controls.password.touched || this.form.controls.confirm_password.touched); }

  accept(): void {
    const current = this.detail();
    if (!current || this.submitting()) return;
    this.submitted.set(true);
    const values = this.form.getRawValue();
    const invalidExisting = current.existing_account && (!values.email || !values.password || this.form.controls.email.invalid);
    const invalidNew = !current.existing_account && (this.form.controls.password.invalid || this.form.controls.confirm_password.invalid || this.mismatch());
    if (invalidExisting || invalidNew) { this.form.markAllAsTouched(); return; }

    this.submitting.set(true);
    this.errorMessage.set(null);
    const complete = () => this.http.acceptInvitation(this.invitation, this.token, current.existing_account ? {} : { password: values.password, confirm_password: values.confirm_password }).subscribe({
      next: () => { this.submitting.set(false); this.state.set('done'); this.message.set('Invitation accepted. Sign in to continue.'); },
      error: (error: HttpErrorResponse) => { this.submitting.set(false); const parsed = parseApiValidationError(error); applyApiValidationErrors(this.form, parsed); this.errorMessage.set(parsed.summary ?? parsed.message); },
    });

    if (current.existing_account) {
      const login = this.auth.currentUser()
        ? this.auth.logout().pipe(switchMap(() => this.auth.login({ email: values.email, password: values.password })))
        : this.auth.login({ email: values.email, password: values.password });
      login.subscribe({ next: complete, error: () => { this.submitting.set(false); this.errorMessage.set('The invited account could not be authenticated. Use the account password or password recovery.'); } });
      return;
    }
    complete();
  }
}
