import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PeopleService } from '../../core/people/people.service';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SpeakerWritePageComponent } from './speaker-write-page.component';

describe('SpeakerWritePageComponent', () => {
  let speakerService: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; assign: ReturnType<typeof vi.fn> };
  beforeEach(async () => {
    speakerService = { create: vi.fn(() => of({ id: 42 })), update: vi.fn(() => of({})), assign: vi.fn(() => of({})) };
    await TestBed.configureTestingModule({
      imports: [SpeakerWritePageComponent],
      providers: [
        { provide: PeopleService, useValue: { getIndustries: () => of([{ id: 1, name: 'Technology' }]), getSkills: () => of([{ id: 4, name: 'Research' }, { id: 5, name: 'Leadership' }]) } },
        { provide: SpeakerService, useValue: speakerService },
        { provide: StaffAccessService, useValue: { hasCapability: () => true } },
      ],
    }).compileComponents();
  });

  it('preserves unique selected skill identifiers while the selector changes', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.setSkills([5, 4, 5]);
    expect(component.form.controls.areas_of_expertise.value).toEqual([5, 4]);
    expect(component.form.dirty).toBe(true);
  });

  it('initializes an edit baseline with normalized skill identifiers', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: '', job_title: '', company_or_organisation: '', industry: { id: 1, name: 'Technology' }, areas_of_expertise: [{ id: 5, name: 'Leadership' }, { id: 4, name: 'Research' }, { id: 4, name: 'Research' }], biography: 'Plain text', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    expect(component.form.getRawValue().areas_of_expertise).toEqual([4, 5]);
    expect(component.form.getRawValue().first_name).toBe('Ada');
    expect(component.form.pristine).toBe(true);
  });

  it('renders only the compact quick-create fields and sends a minimal payload', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.form.patchValue({ first_name: 'Ada', last_name: 'Lovelace', professional_headline: 'Mathematician', job_title: 'Researcher', company_or_organisation: 'Analytical Engines', industry: '1', areas_of_expertise: [4], biography: 'Private profile text', linkedin_url: 'https://linkedin.example/ada', website_url: 'https://example.com' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Industry');
    expect(fixture.nativeElement.textContent).not.toContain('Biography');
    component.submit();
    expect(speakerService.create).toHaveBeenCalledWith({ first_name: 'Ada', last_name: 'Lovelace', professional_headline: 'Mathematician', job_title: 'Researcher', company_or_organisation: 'Analytical Engines' });
  });

  it('keeps the complete profile fields available in full-profile mode', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.presentation = 'full-profile';
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Industry');
    expect(fixture.nativeElement.textContent).toContain('Biography');
    expect(fixture.nativeElement.textContent).toContain('Professional links');
  });

  it('supports focused section presentation without exposing unrelated profile sections', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: '', job_title: '', company_or_organisation: '', industry: null, areas_of_expertise: [], biography: 'Existing biography', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.section = 'biography';
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Biography');
    expect(fixture.nativeElement.textContent).not.toContain('First name');
    expect(fixture.nativeElement.textContent).not.toContain('Professional headline');
    expect(fixture.nativeElement.textContent).not.toContain('Professional information');
    expect(fixture.nativeElement.textContent).not.toContain('Professional links');
  });

  it('submits only the biography field for biography editing', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: 'Mathematician', job_title: 'Author', company_or_organisation: 'Analytical Engines', industry: { id: 1, name: 'Technology' }, areas_of_expertise: [], biography: 'Existing biography', linkedin_url: 'https://linkedin.example/ada', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.section = 'biography';
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    component.form.controls.biography.setValue('Updated biography');
    component.submit();
    expect(speakerService.update).toHaveBeenCalledWith(7, { biography: 'Updated biography', expected_revision: 2 });
  });

  it('does not submit an empty PATCH when a focused section is unchanged', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: '', job_title: '', company_or_organisation: '', industry: null, areas_of_expertise: [], biography: 'Existing biography', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.section = 'links';
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    component.submit();
    expect(speakerService.update).not.toHaveBeenCalled();
  });

  it('disables an unchanged Speaker edit and enables a meaningful change', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: '', job_title: '', company_or_organisation: '', industry: null, areas_of_expertise: [], biography: '', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    expect(component.canSubmit()).toBe(false);
    component.form.controls.biography.setValue('Updated biography');
    expect(component.canSubmit()).toBe(true);
  });

  it('enables a full-profile edit when industry changes', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.presentation = 'full-profile';
    component.speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace', professional_headline: '', job_title: '', company_or_organisation: '', industry: { id: 1, name: 'Technology' }, areas_of_expertise: [], biography: '', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 2, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null };
    component.ngOnChanges({ speaker: { currentValue: component.speaker, previousValue: null, firstChange: true, isFirstChange: () => true } });
    expect(component.canSubmit()).toBe(false);
    component.form.controls.industry.setValue('2');
    expect(component.canSubmit()).toBe(true);
  });

  it('maps API field validation to the shared field errors and preserves the draft', () => {
    speakerService.create = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 400, error: { first_name: ['Use the person\'s preferred name.'] } })));
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    component.form.patchValue({ first_name: 'Ada', last_name: 'Lovelace' });
    fixture.detectChanges();
    component.submit();
    fixture.detectChanges();
    expect(component.form.controls.first_name.getError('api')).toBe("Use the person's preferred name.");
    expect(component.form.controls.first_name.value).toBe('Ada');
    expect(fixture.nativeElement.querySelector('#speaker-first-name-error')?.textContent).toContain("Use the person's preferred name.");
  });

  it('shows errors only for missing required names while optional fields remain quiet', () => {
    const fixture = TestBed.createComponent(SpeakerWritePageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#speaker-first-name-error')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#speaker-last-name-error')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Review this field.');
    expect(fixture.nativeElement.querySelector('#speaker-headline-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('#speaker-job-title-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('#speaker-company-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('#speaker-first-name')?.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.querySelector('#speaker-last-name')?.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).not.toContain('First name and last name are required.');
    component.form.controls.first_name.setValue('Ada');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#speaker-first-name')?.getAttribute('aria-invalid')).toBe('false');
    expect(fixture.nativeElement.querySelector('#speaker-first-name-error')).toBeNull();
  });
});
