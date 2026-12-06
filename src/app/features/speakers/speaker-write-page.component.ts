import { CommonModule } from '@angular/common';
import { Component, DestroyRef, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { PeopleService } from '../../core/people/people.service';
import { Industry, SkillSummary } from '../../core/people/people.types';
import { Speaker, SpeakerCreateRequest, SpeakerDuplicateReview } from '../../core/speakers/speaker.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';

@Component({ selector: 'app-speaker-write-page', standalone: true, imports: [CommonModule, ReactiveFormsModule], templateUrl: './speaker-write-page.component.html', styleUrl: './speaker-write-page.component.css' })
export class SpeakerWritePageComponent {
  @Input() drawer = false; @Output() cancelled = new EventEmitter<void>(); @Output() saved = new EventEmitter<Speaker>();
  private readonly fb = inject(FormBuilder); private readonly service = inject(SpeakerService); private readonly people = inject(PeopleService); private readonly access = inject(StaffAccessService); private readonly destroyRef = inject(DestroyRef);
  readonly form = this.fb.nonNullable.group({ first_name: ['', [Validators.required, Validators.maxLength(150)]], last_name: ['', [Validators.required, Validators.maxLength(150)]], professional_headline: ['', Validators.maxLength(255)], job_title: ['', Validators.maxLength(255)], company_or_organisation: ['', Validators.maxLength(255)], industry: [''], areas_of_expertise: [[] as number[]], biography: [''], linkedin_url: [''], website_url: [''] });
  readonly industries = signal<Industry[]>([]); readonly skills = signal<SkillSummary[]>([]); readonly saving = signal(false); readonly error = signal<string | null>(null); readonly duplicate = signal<SpeakerDuplicateReview | null>(null);
  constructor() { this.people.getIndustries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.industries.set(values) }); this.people.getSkills().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.skills.set(values) }); }
  hasUnsavedEdits(): boolean { return this.form.dirty; }
  submit(confirm = false): void { if (!this.access.hasCapability('EVENTS_CREATE') || this.saving()) return; if (this.form.invalid) { this.form.markAllAsTouched(); return; } this.error.set(null); this.saving.set(true); const raw = this.form.getRawValue(); const payload: SpeakerCreateRequest = { first_name: raw.first_name.trim(), last_name: raw.last_name.trim(), professional_headline: raw.professional_headline.trim(), job_title: raw.job_title.trim(), company_or_organisation: raw.company_or_organisation.trim(), industry: raw.industry ? Number(raw.industry) : null, areas_of_expertise: raw.areas_of_expertise, biography: raw.biography.trim(), linkedin_url: raw.linkedin_url.trim(), website_url: raw.website_url.trim(), ...(confirm && this.duplicate() ? { confirm_distinct: true, duplicate_confirmation: this.duplicate()!.confirmation_token } : {}) }; this.service.create(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.form.markAsPristine(); this.saving.set(false); this.saved.emit(value); }, error: (error: HttpErrorResponse) => { this.saving.set(false); if (error.status === 409 && error.error?.code === 'DUPLICATE_REVIEW_REQUIRED') this.duplicate.set(error.error as SpeakerDuplicateReview); else this.error.set('Speaker could not be created. Review the highlighted fields and try again.'); } }); }
  toggleSkill(id: number, checked: boolean): void { const current = this.form.controls.areas_of_expertise.value; this.form.controls.areas_of_expertise.setValue(checked ? [...new Set([...current, id])] : current.filter(value => value !== id)); this.form.markAsDirty(); }
  cancel(): void { this.cancelled.emit(); }
}
