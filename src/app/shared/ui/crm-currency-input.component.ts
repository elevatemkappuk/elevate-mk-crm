import { Component, forwardRef, input } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR, ValidationErrors, Validator } from '@angular/forms';

@Component({
  selector: 'app-crm-currency-input',
  templateUrl: './crm-currency-input.component.html',
  styleUrl: './crm-currency-input.component.css',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CrmCurrencyInputComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => CrmCurrencyInputComponent), multi: true },
  ],
})
export class CrmCurrencyInputComponent implements ControlValueAccessor, Validator {
  readonly inputId = input<string | null>(null);
  readonly ariaLabel = input('Amount in pounds sterling');
  value = '';
  isDisabled = false;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | number | null): void { this.value = value === null || value === undefined ? '' : String(value); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.isDisabled = isDisabled; }
  validate(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '').trim();
    return value && !/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value) ? { currency: 'Enter a valid amount, for example 1,250.00.' } : null;
  }
  input(value: string): void { const normalized = /[£$,\s]/.test(value) ? normalizeCurrencyValue(value) : value; this.value = normalized; this.onChange(normalized); }
  blur(): void { this.value = normalizeCurrencyValue(this.value); this.onChange(this.value); this.onTouched(); }
}

export function normalizeCurrencyValue(value: string): string {
  const raw = value.trim().replace(/[£$,\s]/g, '');
  if (!raw || !/^\d+(?:\.\d*)?$/.test(raw)) return value;
  const [whole, fraction = ''] = raw.split('.');
  return `${whole.replace(/^0+(?=\d)/, '')}.${fraction.padEnd(2, '0').slice(0, 2)}`;
}
