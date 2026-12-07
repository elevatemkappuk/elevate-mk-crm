import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { canManagePeople } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { buildSponsorCreatePayload, buildSponsorUpdatePayload, sponsorDraftFromRecord } from '../../core/sponsors/sponsor-payload';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorDraft, SponsorDuplicateConflict, SponsorType, SponsorWritePayload } from '../../core/sponsors/sponsors.types';

const EMPTY_DRAFT: SponsorDraft = {
  sponsor_type: 'ORGANIZATION', first_name: '', last_name: '', organization_name: '', website_url: '', linkedin_url: '', description: '',
  industry: '', location: '', individual_email: '', individual_phone: '', organization_contact_email: '', organization_contact_phone: '',
  organization_representative_name: '', organization_representative_job_title: '', organization_representative_email: '', organization_representative_phone: '',
};

@Component({
  selector: 'app-sponsor-write-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './sponsor-write-page.component.html',
  styleUrl: './sponsor-write-page.component.css',
})
export class SponsorWritePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(SponsorsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  readonly editMode = Number.isInteger(this.id) && this.id > 0;
  readonly canManage = computed(() => canManagePeople(this.auth.currentUser()));
  readonly sponsor = signal<Sponsor | null>(null);
  readonly draft = { ...EMPTY_DRAFT };
  readonly loading = signal(this.editMode);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly duplicateConflict = signal<SponsorDuplicateConflict | null>(null);
  readonly notFound = signal(false);

  constructor() {
    if (this.editMode) {
      this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: sponsor => { this.sponsor.set(sponsor); Object.assign(this.draft, sponsorDraftFromRecord(sponsor)); this.loading.set(false); },
        error: (error: HttpErrorResponse) => { this.notFound.set(error.status === 404); this.errorMessage.set(error.status === 404 ? null : 'The Sponsor could not be loaded right now.'); this.loading.set(false); },
      });
    }
  }

  setType(type: SponsorType): void { this.draft.sponsor_type = type; this.duplicateConflict.set(null); }

  submit(): void {
    if (this.submitting() || !this.canManage()) return;
    this.fieldErrors.set({}); this.errorMessage.set(null); this.duplicateConflict.set(null);
    if (!this.validIdentity()) return;
    const update = this.editMode && this.sponsor();
    const changes = update ? buildSponsorUpdatePayload(this.draft, update) : buildSponsorCreatePayload(this.draft);
    if (update) {
      if (Object.keys(changes).length === 0) { void this.router.navigate(['/sponsors', update.id]); return; }
      this.sendUpdate({ ...changes, expected_revision: update.revision });
    } else this.sendCreate(changes);
  }

  confirmDistinct(): void {
    const conflict = this.duplicateConflict();
    if (!conflict || this.submitting()) return;
    const update = this.editMode && this.sponsor();
    const changes = update ? buildSponsorUpdatePayload(this.draft, update) : buildSponsorCreatePayload(this.draft);
    const payload = { ...changes, confirm_distinct: true, duplicate_confirmation: conflict.confirmation_token };
    if (update) this.sendUpdate({ ...payload, expected_revision: update.revision }); else this.sendCreate(payload);
  }

  cancel(): void { if (!this.submitting()) void this.router.navigate(this.editMode ? ['/sponsors', this.id] : ['/sponsors']); }

  private sendCreate(payload: SponsorWritePayload): void {
    this.submitting.set(true);
    this.service.create(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: sponsor => { this.submitting.set(false); void this.router.navigate(['/sponsors', sponsor.id]); },
      error: error => this.handleError(error),
    });
  }

  private sendUpdate(payload: SponsorWritePayload & { expected_revision: number }): void {
    this.submitting.set(true);
    this.service.update(this.id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: sponsor => { this.submitting.set(false); this.sponsor.set(sponsor); void this.router.navigate(['/sponsors', sponsor.id]); },
      error: error => this.handleError(error),
    });
  }

  private validIdentity(): boolean {
    if (this.draft.sponsor_type === 'ORGANIZATION' && !this.draft.organization_name.trim()) { this.fieldErrors.set({ organization_name: 'Organisation name is required.' }); return false; }
    if (this.draft.sponsor_type === 'INDIVIDUAL' && (!this.draft.first_name.trim() || !this.draft.last_name.trim())) { this.fieldErrors.set({ first_name: 'First name and last name are required.' }); return false; }
    return true;
  }

  private handleError(error: HttpErrorResponse): void {
    this.submitting.set(false);
    if (error.status === 409 && isDuplicateConflict(error.error)) { this.duplicateConflict.set(error.error); this.errorMessage.set('Review the possible duplicate Sponsors before continuing.'); return; }
    const parsed = parseApiValidationError(error);
    this.fieldErrors.set(parsed.fields); this.errorMessage.set(parsed.summary ?? 'Sponsor details could not be saved.');
  }
}

function isDuplicateConflict(value: unknown): value is SponsorDuplicateConflict {
  return !!value && typeof value === 'object' && (value as SponsorDuplicateConflict).code === 'DUPLICATE_REVIEW_REQUIRED' && Array.isArray((value as SponsorDuplicateConflict).candidates) && typeof (value as SponsorDuplicateConflict).confirmation_token === 'string';
}

