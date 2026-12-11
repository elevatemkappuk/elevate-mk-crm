import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import { applyApiValidationErrors, captureApiValidationStructure, clearApiValidationErrorForField, parseApiValidationError } from './api-validation';
import { FormArray, FormControl, FormGroup } from '@angular/forms';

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
    expect(parsed.summary).toContain("couldn't complete this request");
    expect(parsed.summary).not.toContain('event_end_after_start');
  });

  it('classifies common transport and authorization outcomes safely', () => {
    expect(parseApiValidationError(new HttpErrorResponse({ status: 401 })).summary).toContain('session has expired');
    expect(parseApiValidationError(new HttpErrorResponse({ status: 403 })).summary).toContain('permission');
    expect(parseApiValidationError(new HttpErrorResponse({ status: 503 })).summary).toContain("couldn't complete this request");
    expect(parseApiValidationError(new HttpErrorResponse({ status: 503 }), 'Registration fallback.').summary).toBe('Registration fallback.');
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

  it('maps indexed nested object errors and wildcard aliases into FormArray groups', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { speakers: [{ name: ['Speaker name is required.'] }, { non_field_errors: ['This speaker is not eligible.'] }] } }));
    const form = new FormGroup({ rows: new FormArray([new FormGroup({ label: new FormControl('') }), new FormGroup({ label: new FormControl('') })]) });
    const unmapped = applyApiValidationErrors(form, parsed, { 'speakers.*.name': 'rows.*.label', 'speakers.*': 'rows.*' });

    expect(unmapped).toEqual([]);
    expect(form.get('rows.0.label')?.errors?.['api']).toContain('required');
    expect(form.get('rows.1')?.errors?.['api']).toContain('not eligible');
  });

  it('supports array-level errors and clears only the edited indexed control', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 400, error: { rows: { non_field_errors: ['At least one row is required.'] }, entries: [{ value: ['Invalid value.'] }, { value: ['Value is duplicated.'] }] } }));
    const form = new FormGroup({ rows: new FormArray([new FormGroup({ value: new FormControl('', { validators: control => control.value === 'keep' ? { client: true } : null }) }), new FormGroup({ value: new FormControl('') })]) });
    form.get('rows.0.value')?.setErrors({ client: true });
    applyApiValidationErrors(form, parsed, { 'entries.*.value': 'rows.*.value' });

    clearApiValidationErrorForField(form, 'rows.1.value');
    expect(form.get('rows.0.value')?.errors?.['api']).toContain('Invalid value');
    expect(form.get('rows.0.value')?.errors?.['client']).toBe(true);
    expect(form.get('rows.1.value')?.errors).toBeNull();
    expect(form.get('rows')?.errors?.['api']).toContain('At least one row');
  });

  it('rejects indexed errors when entries are added or removed after submission', () => {
    const form = new FormGroup({ rows: new FormArray([new FormGroup({ value: new FormControl('first') }), new FormGroup({ value: new FormControl('second') })]) });
    const snapshot = captureApiValidationStructure(form);
    form.controls.rows.push(new FormGroup({ value: new FormControl('third') }));
    const addedResult = applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { rows: [{ value: ['Stale error'] }] } })), {}, snapshot);
    expect(addedResult).toEqual(['Stale error']);
    expect(form.get('rows.0.value')?.errors).toBeNull();

    const secondSnapshot = captureApiValidationStructure(form);
    form.controls.rows.removeAt(0);
    const removedResult = applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { rows: [{ value: ['Another stale error'] }] } })), {}, secondSnapshot);
    expect(removedResult).toEqual(['Another stale error']);
    expect(form.get('rows.0.value')?.errors).toBeNull();
  });

  it('rejects indexed responses after reordering and preserves unrelated errors', () => {
    const first = new FormGroup({ value: new FormControl('', { validators: control => control.value === 'keep' ? { client: true } : null }) });
    const second = new FormGroup({ value: new FormControl('') });
    const form = new FormGroup({ rows: new FormArray([first, second]), title: new FormControl('') });
    first.controls.value.setValue('keep');
    second.controls.value.setErrors({ api: 'Existing server error' });
    const snapshot = captureApiValidationStructure(form);
    form.controls.rows.setControl(0, second);
    form.controls.rows.setControl(1, first);
    const result = applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { rows: [{ value: ['Response belongs to the old first row.'] }] } })), {}, snapshot);
    expect(result).toEqual(['Response belongs to the old first row.']);
    expect(form.get('rows.0.value')?.errors?.['api']).toBe('Existing server error');
    expect(form.get('rows.1.value')?.errors?.['client']).toBe(true);
  });

  it('continues applying indexed responses when the captured structure is unchanged', () => {
    const form = new FormGroup({ rows: new FormArray([new FormGroup({ value: new FormControl('') })]) });
    const snapshot = captureApiValidationStructure(form);
    const result = applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { rows: [{ value: ['Value is invalid.'] }] } })), {}, snapshot);
    expect(result).toEqual([]);
    expect(form.get('rows.0.value')?.errors?.['api']).toContain('invalid');
  });
});
