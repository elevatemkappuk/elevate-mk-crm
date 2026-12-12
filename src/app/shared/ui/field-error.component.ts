import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-field-error',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './field-error.component.html',
  styleUrl: './field-error.component.css',
})
export class FieldErrorComponent implements OnInit {
  readonly control = input.required<AbstractControl>();
  readonly errorId = input.required<string>();
  readonly message = input<string | null>(null);
  private readonly destroyRef = inject(DestroyRef);
  private readonly visibleMessage = signal<string | null>(null);

  ngOnInit(): void {
    const control = this.control();
    control.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh(control));
    this.refresh(control);
  }

  errorMessage(): string | null {
    const control = this.control();
    const visible = this.visibleMessage();
    const errors = control.errors;
    if (visible === null || !control.touched || !errors || Object.keys(errors).length === 0) return null;
    const apiMessage = control.getError('api');
    return apiMessage ? String(apiMessage) : this.message() ?? this.defaultMessage();
  }

  private refresh(control: AbstractControl): void {
    const errors = control.errors;
    if (!control.touched || !errors || Object.keys(errors).length === 0) {
      this.visibleMessage.set(null);
      return;
    }
    const apiMessage = control.getError('api');
    this.visibleMessage.set(apiMessage ? String(apiMessage) : this.message() ?? this.defaultMessage());
  }

  private defaultMessage(): string {
    const errors = this.control().errors ?? {};
    if (errors['required']) return 'This field is required.';
    if (errors['maxlength']) return `Enter no more than ${errors['maxlength'].requiredLength} characters.`;
    if (errors['api']) return String(errors['api']);
    if (errors['settings']) return String(errors['settings']);
    return 'Review this field.';
  }
}
