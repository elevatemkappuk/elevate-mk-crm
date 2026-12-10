import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { applyApiValidationErrors, clearApiValidationError, parseApiValidationError } from '../../core/http/api-validation';

describe('Venue and Space shared validation integration', () => {
  it('attaches API field errors to the venue controls and preserves unrelated errors', () => {
    const form = new FormGroup({ name: new FormControl(''), postcode: new FormControl('') });
    applyApiValidationErrors(form, parseApiValidationError(new HttpErrorResponse({ status: 400, error: { name: ['A venue name is required.'], postcode: ['Enter a valid postcode.'] } })));
    expect(form.controls.name.errors?.['api']).toContain('venue name');
    expect(form.controls.postcode.errors?.['api']).toContain('valid postcode');
    clearApiValidationError(form.controls.name);
    expect(form.controls.name.errors).toBeNull();
    expect(form.controls.postcode.errors?.['api']).toContain('valid postcode');
  });

  it('keeps non-field space validation safe for the form-level summary', () => {
    const parsed = parseApiValidationError(new HttpErrorResponse({ status: 409, error: { detail: ['The Space changed elsewhere.'] } }));
    expect(parsed.summary).toContain('changed elsewhere');
    expect(parsed.fields).toEqual({});
  });
});
