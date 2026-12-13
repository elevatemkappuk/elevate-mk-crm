import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import { canManagePeople } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { formatForbiddenError } from '../../core/http/forbidden-error';
import { applyApiValidationErrors, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';
import { PeopleService } from '../../core/people/people.service';
import { CreateMemberRequest, DuplicatePersonConflict, IdentityOverrideRequest, PersonListItem, UpdatePersonRequest } from '../../core/people/people.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { PersonDuplicateConflictComponent } from './person-duplicate-conflict.component';
import { PersonFormComponent, PersonFormSubmission } from './person-form.component';
import { redactPersonAfterAccessLoss } from '../../core/people/person-privacy';
import { buildPersonUpdatePayload } from '../../core/people/person-payload';

type WriteMode = 'contact' | 'member' | 'edit';

@Component({
  selector: 'app-person-write-page',
  imports: [CommonModule, PersonFormComponent, PersonDuplicateConflictComponent, ConfirmationDialogComponent, StateMessageComponent],
  templateUrl: './person-write-page.component.html',
  styleUrl: './person-write-page.component.css',
})
export class PersonWritePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly staffAccess = inject(StaffAccessService, { optional: true });
  private readonly peopleService = inject(PeopleService);
  private readonly destroyRef = inject(DestroyRef);
  readonly drawer = input(false);
  readonly initialMode = input<WriteMode | null>(null);
  readonly lockMode = input(false);
  readonly suppressCreationNavigation = input(false);
  readonly existingPersonAction = input<'view' | 'select'>('view');
  readonly existingPerson = input<PersonListItem | null>(null);
  readonly cancelled = output<void>();
  readonly saved = output<PersonListItem>();
  readonly existingPersonSelected = output<number>();
  readonly personForm = viewChild(PersonFormComponent);
  readonly mode = signal<WriteMode>(this.initialMode() ?? ((this.route.snapshot.data['mode'] as WriteMode) || 'member'));
  readonly person = signal<PersonListItem | null>(null);
  readonly loading = signal(this.mode() === 'edit');
  readonly notFound = signal(false);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly emailFieldError = signal<string | null>(null);
  readonly mobileFieldError = signal<string | null>(null);
  readonly duplicateConflict = signal<DuplicatePersonConflict | null>(null);
  readonly pendingSubmission = signal<PersonFormSubmission | null>(null);
  readonly identityOverrideConfirmationOpen = signal(false);
  private initialModeApplied: WriteMode | null = null;
  private modeSelectedByUser = false;
  readonly canManagePeople = computed(() => canManagePeople(this.auth.currentUser()));
  readonly contactFieldsEditable = computed(() => this.canManagePeople() && !!this.staffAccess?.hasCapability('PERSON_CONTACT_READ'));
  readonly demographicFieldsEditable = computed(() => this.canManagePeople() && !!this.staffAccess?.hasCapability('PERSON_DEMOGRAPHIC_READ'));
  readonly submitLabel = computed(() => this.mode() === 'edit' ? 'Save changes' : this.mode() === 'contact' ? 'Create Contact' : this.drawer() ? 'Add person' : 'Create Member');
  readonly intro = computed(() => this.mode() === 'member' ? 'Create a new Person and active Membership in one step.' : this.mode() === 'contact' ? 'Create a new CRM Person without a Membership.' : 'Update the Person-owned details for this CRM record.');
  canSubmit(): boolean { return !this.submitting() && this.canManagePeople() && !!this.personForm() && this.personForm()!.canSubmit(); }
  readonly duplicateMessage = computed(() => {
    const conflict = this.duplicateConflict();
    if (conflict?.code === 'duplicate_person') {
      return 'Another person already uses this mobile number. Shared mobile numbers are allowed, but check that these are separate people before continuing.';
    }
    if (conflict?.code === 'IDENTITY_COLLISION' && conflict.match_reasons?.includes('EMAIL')) {
      return 'A person with this email already exists. Review the existing person before continuing.';
    }
    return this.mode() === 'edit'
      ? 'The new email or mobile number matches another existing Person. Review the existing record before saving this change.'
      : 'A Person with the same email or mobile number already exists. Review the existing record before creating another one.';
  });

  constructor() {
    effect(() => {
      const initialMode = this.initialMode();
      if (!initialMode || initialMode === 'edit' || this.modeSelectedByUser || this.initialModeApplied === initialMode) return;
      this.initialModeApplied = initialMode;
      untracked(() => {
        if (this.mode() !== 'edit' && this.mode() !== initialMode) this.mode.set(initialMode);
      });
    });
    effect(() => {
      const staffAccess = this.staffAccess;
      if (!staffAccess?.isReady()) return;
      const contactLost = !staffAccess.hasCapability('PERSON_CONTACT_READ');
      const demographicLost = !staffAccess.hasCapability('PERSON_DEMOGRAPHIC_READ');
      if (!contactLost && !demographicLost) return;
      untracked(() => this.redactDraftAfterAccessLoss());
      const person = this.person();
      if (person) {
        const redacted = redactPersonAfterAccessLoss(person, contactLost, demographicLost);
        if (redacted !== person) untracked(() => this.person.set(redacted));
      }
    });
    effect(() => {
      const person = this.existingPerson();
      if (person) { this.mode.set('edit'); this.person.set(person); this.loading.set(false); }
    });
    if (this.mode() === 'edit') {
      const personId = Number(this.route.snapshot.paramMap.get('id'));
      if (!Number.isInteger(personId) || personId < 1) { this.notFound.set(true); this.loading.set(false); return; }
      this.peopleService.getPerson(personId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (person) => { this.person.set(person); this.loading.set(false); },
        error: (error: HttpErrorResponse) => { this.notFound.set(error.status === 404); this.errorMessage.set(error.status === 404 ? null : 'The person record could not be loaded right now.'); this.loading.set(false); },
      });
  }
}
  submit(submission: PersonFormSubmission): void {
    if (this.submitting() || !this.canManagePeople() || !this.canSubmit()) {
      this.personForm()?.form.markAllAsTouched();
      return;
    }
    this.emailFieldError.set(null);
    this.mobileFieldError.set(null);
    this.pendingSubmission.set(submission);
    this.submitCreation(submission);
  }

  changeType(type: 'member' | 'contact'): void {
    if (this.submitting() || this.mode() === type) return;
    this.modeSelectedByUser = true;
    this.mode.set(type);
    this.clearCollisionReview();
  }

  clearCollisionReview(): void {
    this.pendingSubmission.set(null);
    this.duplicateConflict.set(null);
    this.identityOverrideConfirmationOpen.set(false);
    this.emailFieldError.set(null);
    this.mobileFieldError.set(null);
  }

  private redactDraftAfterAccessLoss(): void {
    const form = this.personForm()?.form;
    if (!form) return;
    if (!this.contactFieldsEditable()) form.patchValue({ primary_email: '', mobile: '' }, { emitEvent: false });
    if (!this.demographicFieldsEditable()) form.patchValue({ age_range: '', gender: '' }, { emitEvent: false });
    clearApiValidationErrors(form);
    this.emailFieldError.set(null);
    this.mobileFieldError.set(null);
  }

  hasUnsavedEdits(): boolean {
    return this.mode() === 'contact' || !!this.personForm()?.hasUnsavedEdits();
  }

  openIdentityOverrideConfirmation(): void {
    const submission = this.pendingSubmission();
    const conflict = this.duplicateConflict();
    if (this.submitting() || !submission || !conflict) return;
    if (this.mode() === 'edit' && !('collision' in conflict)) {
      this.submitCreation(submission, { allow_duplicate_mobile: true });
      return;
    }
    if (!this.submitting()) {
      this.identityOverrideConfirmationOpen.set(true);
    }
  }

  cancelIdentityOverrideConfirmation(): void {
    this.identityOverrideConfirmationOpen.set(false);
  }

  confirmIdentityOverride(): void {
    const submission = this.pendingSubmission();
    const conflict = this.duplicateConflict();
    if (this.submitting() || !this.canManagePeople() || !submission || !conflict) return;
    this.identityOverrideConfirmationOpen.set(false);
    if (!('collision' in conflict)) {
      this.submitCreation(submission, { allow_duplicate_mobile: true });
    } else {
      this.submitCreation(submission, {
        confirm_identity_override: true,
        reviewed_collision: conflict.collision,
      });
    }
  }

  identityOverrideConfirmationMessage(): string {
    const conflict = this.duplicateConflict();
    if (!conflict || !('collision' in conflict)) {
      return 'Another Person already uses this mobile number. Only continue if you are sure these records belong to different people.';
    }
    const type = conflict.collision.collision;
    const subject = conflict.candidates.length > 1 ? 'CRM People already use' : 'A CRM Person already uses';
    if (type === 'EMAIL_AND_MOBILE_COLLISION') {
      return `${subject} this email address and mobile number. Only continue if you are sure these records belong to different people.`;
    }
    if (type === 'EMAIL_COLLISION') {
      return `${subject} this email address. Only continue if you are sure these records belong to different people. The new Person may share the same email address.`;
    }
    return `${subject} this mobile number. Only continue if you are sure these records belong to different people.`;
  }

  private submitCreation(submission: PersonFormSubmission, identityOverride?: IdentityOverrideRequest | { allow_duplicate_mobile: true }): void {
    if (this.mode() === 'edit' && !identityOverride) {
      const changed = buildPersonUpdatePayload(submission.person, this.person()!);
      if (Object.keys(changed).length === 0) {
        const current = this.person();
        if (current) { this.personForm()?.form.markAsPristine(); this.saved.emit(current); }
        return;
      }
    }
    this.submitting.set(true); this.errorMessage.set(null); this.duplicateConflict.set(null);
    const request = this.mode() === 'contact'
      ? this.peopleService.createContact(identityOverride ? { ...submission.person, ...identityOverride } : submission.person)
      : this.mode() === 'member'
        ? this.peopleService.createMember(identityOverride
          ? { ...submission.person, joined_at: submission.joined_at!, membership_source: 'STAFF', ...identityOverride }
          : { ...submission.person, joined_at: submission.joined_at!, membership_source: 'STAFF' } satisfies CreateMemberRequest)
        : this.peopleService.updatePerson(this.person()!.id, {
          ...buildPersonUpdatePayload(submission.person, this.person()!),
          ...(identityOverride && 'allow_duplicate_mobile' in identityOverride ? identityOverride : {}),
        } satisfies UpdatePersonRequest);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (person) => { this.submitting.set(false); this.saved.emit(person); const returnEventId = Number(this.route.snapshot.queryParamMap.get('return_event_id')); const returnTab = this.route.snapshot.queryParamMap.get('return_tab'); if (!this.suppressCreationNavigation() && this.mode() === 'contact' && returnEventId > 0 && returnTab === 'participants') { void this.router.navigate(['/events', returnEventId], { queryParams: { tab: returnTab, person_id: person.id } }); } else if ((!this.drawer() || this.mode() !== 'edit') && !this.suppressCreationNavigation()) void this.router.navigate(['/people', person.id]); },
      error: (error: HttpErrorResponse) => { this.submitting.set(false); this.handleError(error); },
    });
  }

  cancel(): void {
    if (this.submitting()) return;
    if (this.drawer()) { this.cancelled.emit(); return; }
    void this.router.navigate(this.mode() === 'edit' && this.person() ? ['/people', this.person()!.id] : ['/people']);
  }

  private handleError(error: HttpErrorResponse): void {
    if (error.status === 409 && isDuplicatePersonConflict(error.error)) {
      this.duplicateConflict.set(error.error);
      if (error.error.code === 'IDENTITY_COLLISION_STALE') this.errorMessage.set('The identity review is no longer current. Refresh the Person and review the latest details.');
      return;
    }
    const parsed = parseApiValidationError(error);
    if (error.status === 400) {
      const form = this.personForm()?.form;
      const unmapped = form ? applyApiValidationErrors(form, parsed) : Object.values(parsed.fields);
      this.emailFieldError.set(parsed.fields['primary_email'] ?? null);
      this.mobileFieldError.set(parsed.fields['mobile'] ?? null);
      const validationFallback = 'Person details need to be corrected before they can be saved.';
      const summary = parsed.kind === 'unexpected' ? validationFallback : parsed.summary ?? validationFallback;
      this.errorMessage.set(unmapped.length ? `${summary} ${unmapped.join(' ')}` : summary);
      return;
    }
    if (error.status === 403) {
      this.redactDraftAfterAccessLoss();
      this.errorMessage.set(formatForbiddenError(error, 'You no longer have permission to manage People.'));
      return;
    }
    if (error.status === 404) { this.notFound.set(true); return; }
    if (error.status === 409) { this.errorMessage.set(parsed.summary ?? 'This person state changed. Refresh the record and try again.'); return; }
    this.errorMessage.set(parsed.message);
  }
}
function isDuplicatePersonConflict(value: unknown): value is DuplicatePersonConflict {
  const conflict = value as Partial<DuplicatePersonConflict> | null;
  return Boolean(conflict && typeof conflict === 'object'
    && ((conflict.code === 'duplicate_person' && Array.isArray(conflict.matches))
      || ((conflict.code === 'IDENTITY_COLLISION' || conflict.code === 'IDENTITY_COLLISION_STALE')
        && Array.isArray(conflict.candidates) && conflict.collision)));
}
