import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

@Component({
  selector: 'app-field-error',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './field-error.component.html',
  styleUrl: './field-error.component.css',
})
export class FieldErrorComponent {
  readonly control = input.required<AbstractControl>();
  readonly errorId = input.required<string>();
  readonly message = input<string | null>(null);
  visible(): boolean { return this.control().touched && this.control().invalid; }
  text(): string { return this.message() ?? this.defaultMessage(); }

  private defaultMessage(): string {
    const errors = this.control().errors ?? {};
    if (errors['required']) return 'This field is required.';
    if (errors['maxlength']) return `Enter no more than ${errors['maxlength'].requiredLength} characters.`;
    if (errors['api']) return String(errors['api']);
    return 'Review this field.';
  }
}
