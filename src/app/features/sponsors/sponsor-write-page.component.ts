import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { canManagePeople } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { buildSponsorCreatePayload, buildSponsorUpdatePayload, sponsorDraftFromRecord } from '../../core/sponsors/sponsor-payload';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorDraft, SponsorDuplicateConflict, SponsorType, SponsorWritePayload } from '../../core/sponsors/sponsors.types';
import { PeopleService } from '../../core/people/people.service';
import { Industry } from '../../core/people/people.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';

const EMPTY_DRAFT: SponsorDraft = {
  sponsor_type: 'ORGANIZATION', first_name: '', last_name: '', organization_name: '', website_url: '', linkedin_url: '', description: '',
  industry: '', location: '', individual_email: '', individual_phone: '', organization_contact_email: '', organization_contact_phone: '',
  organization_representative_name: '', organization_representative_job_title: '', organization_representative_email: '', organization_representative_phone: '',
};

@Component({
  selector: 'app-sponsor-write-page',
  imports: [CommonModule, FormsModule, RouterLink, CrmDrawerComponent],
  templateUrl: './sponsor-write-page.component.html',
  styleUrl: './sponsor-write-page.component.css',
})
export class SponsorWritePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(SponsorsService);
  private readonly people = inject(PeopleService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly drawerMode = input(true);
  readonly sponsorId = input<number | null>(null);
  readonly closed = output<void>();
  readonly saved = output<Sponsor>();
  readonly id = computed(() => this.sponsorId() ?? Number(this.route.snapshot.paramMap.get('id')));
  readonly editMode = computed(() => Number.isInteger(this.id()) && this.id() > 0);
  readonly canManage = computed(() => canManagePeople(this.auth.currentUser()));
  readonly sponsor = signal<Sponsor | null>(null);
  readonly industries = signal<Industry[]>([]);
  readonly draft = { ...EMPTY_DRAFT };
  readonly loading = signal(this.editMode());
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly duplicateConflict = signal<SponsorDuplicateConflict | null>(null);
  readonly notFound = signal(false);
  readonly formId = `sponsor-write-form-${Math.random().toString(36).slice(2)}`;
  readonly formDirty = signal(false);

  constructor() {
    this.people.getIndustries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.industries.set(values) });
    effect(() => {
      if (!this.editMode()) return;
      this.service.get(this.id()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: sponsor => { this.sponsor.set(sponsor); Object.assign(this.draft, sponsorDraftFromRecord(sponsor)); this.loading.set(false); },
        error: (error: HttpErrorResponse) => { this.notFound.set(error.status === 404); this.errorMessage.set(error.status === 404 ? null : 'The Sponsor could not be loaded right now.'); this.loading.set(false); },
      });
    });
  }

  isLegacyIndustry(): boolean {
    const value = this.draft.industry.trim();
    return !!value && !this.industries().some(industry => industry.name === value);
  }

  setType(type: SponsorType): void { this.draft.sponsor_type = type; this.duplicateConflict.set(null); }
  clearEditedError(event: Event): void { const field = (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null)?.name; if (!field) return; this.fieldErrors.update(errors => { if (!(field in errors)) return errors; const next = { ...errors }; delete next[field]; return next; }); }

  submit(): void {
    if (this.submitting() || !this.canManage()) return;
    this.fieldErrors.set({}); this.errorMessage.set(null); this.duplicateConflict.set(null);
    if (!this.validIdentity()) return;
    const update = this.editMode() && this.sponsor();
    const changes = update ? buildSponsorUpdatePayload(this.draft, update) : buildSponsorCreatePayload(this.draft);
    if (update) {
      if (Object.keys(changes).length === 0) { this.finish(update); return; }
      this.sendUpdate({ ...changes, expected_revision: update.revision });
    } else this.sendCreate(changes);
  }

  confirmDistinct(): void {
    const conflict = this.duplicateConflict();
    if (!conflict || this.submitting()) return;
    const update = this.editMode() && this.sponsor();
    const changes = update ? buildSponsorUpdatePayload(this.draft, update) : buildSponsorCreatePayload(this.draft);
    const payload = { ...changes, confirm_distinct: true, duplicate_confirmation: conflict.confirmation_token };
    if (update) this.sendUpdate({ ...payload, expected_revision: update.revision }); else this.sendCreate(payload);
  }

  cancel(): void { if (this.submitting()) return; if (this.drawerMode()) this.closed.emit(); else void this.router.navigate(this.editMode() ? ['/sponsors', this.id()] : ['/sponsors']); }

  private finish(sponsor: Sponsor): void { this.submitting.set(false); if (this.drawerMode()) { this.saved.emit(sponsor); this.closed.emit(); } else void this.router.navigate(['/sponsors', sponsor.id]); }

  private sendCreate(payload: SponsorWritePayload): void {
    this.submitting.set(true);
    this.service.create(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: sponsor => this.finish(sponsor),
      error: error => this.handleError(error),
    });
  }

  private sendUpdate(payload: SponsorWritePayload & { expected_revision: number }): void {
    this.submitting.set(true);
    this.service.update(this.id(), payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: sponsor => { this.sponsor.set(sponsor); this.finish(sponsor); },
      error: error => this.handleError(error),
    });
  }

  private validIdentity(): boolean {
    if (this.draft.sponsor_type === 'ORGANIZATION' && !this.draft.organization_name.trim()) { this.fieldErrors.set({ organization_name: 'Organisation name is required.' }); return false; }
    if (this.draft.sponsor_type === 'INDIVIDUAL' && (!this.draft.first_name.trim() || !this.draft.last_name.trim())) { this.fieldErrors.set({ first_name: 'First name and last name are required.' }); return false; }
    return true;
  }
  canSubmit(): boolean {
    const identityReady = this.draft.sponsor_type === 'ORGANIZATION' ? !!this.draft.organization_name.trim() : !!this.draft.first_name.trim() && !!this.draft.last_name.trim();
    if (this.submitting() || this.loading() || !this.canManage() || !identityReady || Object.keys(this.fieldErrors()).length > 0) return false;
    const current = this.sponsor();
    return !current || Object.keys(buildSponsorUpdatePayload(this.draft, current)).length > 0;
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

