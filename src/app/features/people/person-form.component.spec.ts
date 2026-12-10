import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PersonListItem } from '../../core/people/people.types';
import { PersonFormComponent, PersonFormSubmission } from './person-form.component';

const canonicalPerson: PersonListItem = {
  id: 1,
  first_name: 'Ama',
  last_name: 'Amoah',
  primary_email: 'ama@example.com',
  mobile: '991000001',
  location: 'Lilongwe',
  age_range: '25_29',
  gender: 'NON_BINARY',
  archived_at: null,
  created_at: '2026-09-01T12:00:00Z',
  updated_at: '2026-09-01T12:00:00Z',
};

describe('PersonFormComponent', () => {
  let fixture: ComponentFixture<PersonFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PersonFormComponent] }).compileComponents();
    fixture = TestBed.createComponent(PersonFormComponent);
    fixture.componentRef.setInput('member', true);
    fixture.detectChanges();
  });

  it('requires names, validates email, and emits a canonical member payload', () => {
    const component = fixture.componentInstance;
    const submissions: PersonFormSubmission[] = [];
    component.submitted.subscribe((value) => submissions.push(value));
    component.submit();
    expect(component.form.controls.first_name.hasError('required')).toBe(true);
    expect(component.form.controls.last_name.hasError('required')).toBe(true);

    component.form.setValue({ first_name: ' Ama ', last_name: ' Amoah ', primary_email: 'not-email', mobile: '', location: '', age_range: '25_29', gender: 'NON_BINARY', joined_at: '2026-08-31' });
    component.submit();
    fixture.detectChanges();
    expect(component.form.controls.primary_email.hasError('email')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Enter a valid email address.');

    component.form.patchValue({ primary_email: ' ama@example.com ', mobile: ' 07911 123 456 ' });
    component.submit();
    expect(submissions).toEqual([{ person: { first_name: 'Ama', last_name: 'Amoah', primary_email: 'ama@example.com', mobile: '07911 123 456', location: '', age_range: '25_29', gender: 'NON_BINARY' }, joined_at: '2026-08-31' }]);
  });

  it('renders shared canonical options and preselects canonical demographic values', () => {
    fixture.componentRef.setInput('initialPerson', canonicalPerson);
    fixture.detectChanges();

    const ageSelect = fixture.nativeElement.querySelector('select[formControlName="age_range"]') as HTMLSelectElement;
    const genderSelect = fixture.nativeElement.querySelector('select[formControlName="gender"]') as HTMLSelectElement;
    const ageLabels = Array.from(ageSelect.options).map((option) => option.text);
    const genderLabels = Array.from(genderSelect.options).map((option) => option.text);

    expect(ageLabels).toEqual(['Not specified', 'Under 25', '25 - 29', '30 - 34', '35 - 39', '40 - 45', 'Over 45']);
    expect(genderLabels).toEqual(['Not specified', 'Male', 'Female', 'Non-Binary', 'Transgender', 'Other']);
    expect(ageSelect.value).toBe('25_29');
    expect(genderSelect.value).toBe('NON_BINARY');
  });

  it('reserves drawer validation space for inline field messages', () => {
    fixture.componentRef.setInput('drawer', true);
    fixture.detectChanges();
    const slots = fixture.nativeElement.querySelectorAll('.validation-slot');
    expect(slots.length).toBe(4);
    expect(Array.from(slots).every((slot: unknown) => (slot as HTMLElement).textContent?.trim() === '')).toBe(true);
    fixture.componentInstance.form.controls.first_name.markAsTouched();
    fixture.componentInstance.form.controls.primary_email.setValue('invalid');
    fixture.componentInstance.form.controls.primary_email.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.validation-slot small')?.textContent).toContain('First name is required.');
    expect(fixture.nativeElement.querySelectorAll('.validation-slot').length).toBe(4);
  });

  it('omits protected fields when the effective capabilities do not allow editing', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('contactFieldsEditable', false);
    fixture.componentRef.setInput('demographicFieldsEditable', false);
    fixture.detectChanges();
    component.form.setValue({
      first_name: 'Ama', last_name: 'Amoah', primary_email: 'masked@example.com',
      mobile: 'Restricted', location: 'Lilongwe', age_range: '25_29',
      gender: 'NON_BINARY', joined_at: '2026-08-31',
    });
    const submissions: PersonFormSubmission[] = [];
    component.submitted.subscribe(value => submissions.push(value));
    component.submit();

    expect(submissions).toEqual([{
      person: { first_name: 'Ama', last_name: 'Amoah', location: 'Lilongwe' },
      joined_at: '2026-08-31',
    }]);
  });

  it('shows restricted demographics and preserves authorized contact fields in the Manager capability combination', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('contactFieldsEditable', true);
    fixture.componentRef.setInput('demographicFieldsEditable', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('select[formControlName="age_range"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('select[formControlName="gender"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.privacy-restricted-field').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.privacy-form-note')?.textContent).toContain('Some personal details are restricted');

    component.form.setValue({
      first_name: 'Ama', last_name: 'Amoah', primary_email: 'ama@example.com',
      mobile: '07911 123 456', location: 'Lilongwe', age_range: '25_29',
      gender: 'NON_BINARY', joined_at: '2026-08-31',
    });
    const submissions: PersonFormSubmission[] = [];
    component.submitted.subscribe(value => submissions.push(value));
    component.submit();

    expect(submissions[0]?.person).toEqual({
      first_name: 'Ama', last_name: 'Amoah', primary_email: 'ama@example.com',
      mobile: '07911 123 456', location: 'Lilongwe',
    });
  });

  it('renders shared server errors accessibly and clears only the edited control error', () => {
    const component = fixture.componentInstance;
    component.form.controls.primary_email.setErrors({ api: 'That email cannot be used.' });
    component.form.controls.primary_email.markAsTouched();
    component.form.controls.mobile.setErrors({ api: 'That mobile number cannot be used.' });
    component.form.controls.mobile.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#person-error-email')?.textContent).toContain('That email cannot be used.');
    expect(fixture.nativeElement.querySelector('#person-field-email')?.getAttribute('aria-describedby')).toContain('person-error-email');
    component.form.controls.primary_email.setValue('new@example.com');
    expect(component.form.controls.primary_email.errors).toBeNull();
    expect(component.form.controls.mobile.errors?.['api']).toContain('mobile number');
  });
});
