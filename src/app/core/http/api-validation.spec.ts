import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import { parseApiValidationError } from './api-validation';
import { applyApiValidationErrors } from './api-validation';
import { FormControl, FormGroup } from '@angular/forms';

describe('parseApiValidationError', () => {
  it('maps non-field date validation to a safe summary', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { __all__: ['The end date and time must be later than the start date and time.'] } }));
    expect(parsed.kind).toBe('validation');
    expect(parsed.summary).toContain('end date and time');
  });

  it('flattens DRF field arrays and applies them to matching controls', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { agreed_amount: ['A valid number is required.'], nested: { value: ['Invalid value.'] } } }));
    const form = new FormGroup({ agreed_amount: new FormControl(''), nested: new FormGroup({ value: new FormControl('') }) });
    const unmapped = applyApiValidationErrors(form, parsed);
    expect(unmapped).toEqual([]);
    expect(form.controls.agreed_amount.errors?.['api']).toBe('A valid number is required.');
    expect(form.get('nested.value')?.errors?.['api']).toBe('Invalid value.');
  });

  it('retains an unmapped DRF field error as safe form-level text', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { arrangement: ['The arrangement is not associated with this Event.'] } }));
    expect(parsed.fields['arrangement']).toContain('not associated');
    expect(parsed.message).toContain('not associated');
  });

  it('does not expose technical constraint messages', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { __all__: ['Constraint "event_end_after_start" is violated.'] } }));
    expect(parsed.summary).toContain('request could not be completed');
    expect(parsed.summary).not.toContain('event_end_after_start');
  });

  it('classifies common transport and authorization outcomes safely', () => {
    expect(parseApiValidationError(new HttpErrorResponse({ status: 401 })).summary).toContain('session has expired');
    expect(parseApiValidationError(new HttpErrorResponse({ status: 403 })).summary).toContain('permission');
    expect(parseApiValidationError(new HttpErrorResponse({ status: 503 })).summary).toContain('server could not complete');
    expect(parseApiValidationError(new HttpErrorResponse({ status: 0 })).kind).toBe('network');
  });
});
