import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import { applyApiValidationErrors, clearApiValidationErrorForField, parseApiValidationError } from './api-validation';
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

  it('supports field aliases and clears only the edited server error', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { speaker_ids: ['Select an eligible speaker.'], title: ['Title is already in use.'] } }));
    const form = new FormGroup({ event_speaker_ids: new FormControl(''), title: new FormControl('') });
    applyApiValidationErrors(form, parsed, { speaker_ids: 'event_speaker_ids' });
    clearApiValidationErrorForField(form, 'event_speaker_ids');
    expect(form.controls.event_speaker_ids.errors).toBeNull();
    expect(form.controls.title.errors?.['api']).toContain('already in use');
  });

  it('preserves unrelated server errors when a later response addresses one field', () => {
    const form = new FormGroup({ title: new FormControl(''), description: new FormControl('') });
    applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { title: ['Title is invalid.'], description: ['Description is invalid.'] } })));
    applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { title: ['Title is still invalid.'] } })));
    expect(form.controls.title.errors?.['api']).toContain('still invalid');
    expect(form.controls.description.errors?.['api']).toContain('Description is invalid');
  });
});
