import '@angular/compiler';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Component } from '@angular/core';

import { FieldErrorComponent } from './field-error.component';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  template: '<app-field-error [control]="control" errorId="field-error" />',
})
class HostComponent {
  readonly control = new FormControl('', { nonNullable: true });
}

describe('FieldErrorComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
  });

  it('does not render an error for an untouched control', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it.each([
    ['touched', (control: FormControl) => control.markAsTouched()],
    ['dirty', (control: FormControl) => control.markAsDirty()],
  ])('does not render a valid %s control error', (_state, mark) => {
    mark(fixture.componentInstance.control);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('renders a touched validation error with its accessible id', () => {
    fixture.componentInstance.control.setErrors({ required: true });
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#field-error')?.textContent).toContain('required');
  });

  it('does not render null, undefined or empty error states', () => {
    fixture.componentInstance.control.markAsTouched();
    fixture.componentInstance.control.setErrors(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.componentInstance.control.setErrors({});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('renders recognised, unknown and explicit server errors only when invalid', () => {
    fixture.componentInstance.control.setErrors({ maxlength: { requiredLength: 10, actualLength: 11 } });
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('no more than 10');
    fixture.componentInstance.control.setErrors({ custom: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Review this field.');
    fixture.componentInstance.control.setErrors({ api: 'The value is already used.' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('The value is already used.');
    fixture.componentInstance.control.setErrors({ settings: 'Capacity cannot be lower than the 3 currently occupied places.' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Capacity cannot be lower than the 3 currently occupied places.');
  });

  it('preserves the accessible error association only while visible', () => {
    fixture.componentInstance.control.setErrors({ required: true });
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    const error = fixture.nativeElement.querySelector('#field-error');
    expect(error?.getAttribute('role')).toBe('alert');
    fixture.componentInstance.control.setErrors(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#field-error')).toBeNull();
  });

  it('re-reads current errors after an invalid-to-valid transition', () => {
    const control = fixture.componentInstance.control;
    control.setErrors({ settings: 'Capacity cannot be lower than the 3 currently occupied places.' });
    control.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Capacity cannot be lower than the 3 currently occupied places.');

    control.setErrors(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    control.setErrors({ settings: 'Capacity cannot be lower than the 3 currently occupied places.' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Capacity cannot be lower than the 3 currently occupied places.');
  });

  it('supports multiple invalid controls without coupling visibility to focus', () => {
    fixture.componentInstance.control.setErrors({ required: true });
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    expect(fixture.nativeElement.querySelector('#field-error')).not.toBeNull();
    input.remove();
  });
});
