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
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.hidden).toBe(true);
  });

  it('renders a touched validation error with its accessible id', () => {
    fixture.componentInstance.control.setErrors({ required: true });
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#field-error')?.textContent).toContain('required');
  });
});
