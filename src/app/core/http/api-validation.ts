import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';

export interface ParsedApiValidationError {
  fields: Record<string, string>;
  summary: string | null;
  /** Safe text for a form-level message when no visible control owns an error. */
  message: string;
  kind: 'validation' | 'permission' | 'network' | 'unexpected';
}

const SAFE_FALLBACK = 'The request could not be completed. Review the highlighted fields and try again.';
const TECHNICAL_MESSAGE = /constraint|exception|traceback|integrity|stack trace|syntax error|sqlstate|password|token|secret/i;

function safeMessage(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 300 && !TECHNICAL_MESSAGE.test(value);
}

export function parseApiValidationError(error: unknown): ParsedApiValidationError {
  if (!(error instanceof HttpErrorResponse)) return { fields: {}, summary: SAFE_FALLBACK, message: SAFE_FALLBACK, kind: 'unexpected' };
  if (error.status === 401) return { fields: {}, summary: 'Your session has expired. Sign in again and retry.', message: 'Your session has expired. Sign in again and retry.', kind: 'permission' };
  if (error.status === 403) return { fields: {}, summary: 'You do not have permission to make this change.', message: 'You do not have permission to make this change.', kind: 'permission' };
  if (error.status === 404) return { fields: {}, summary: 'The requested resource could not be found or is no longer available.', message: 'The requested resource could not be found or is no longer available.', kind: 'unexpected' };
  if (error.status === 409) return { fields: {}, summary: 'The record changed elsewhere. Reload the latest version and retry.', message: 'The record changed elsewhere. Reload the latest version and retry.', kind: 'validation' };
  if (error.status === 429) return { fields: {}, summary: 'Too many requests were made. Wait a moment and try again.', message: 'Too many requests were made. Wait a moment and try again.', kind: 'unexpected' };
  if (error.status >= 500) return { fields: {}, summary: 'The server could not complete the request. Try again later.', message: 'The server could not complete the request. Try again later.', kind: 'unexpected' };
  if (error.status === 0) return { fields: {}, summary: 'The request could not reach the server. Check your connection and try again.', message: 'The request could not reach the server. Check your connection and try again.', kind: 'network' };
  const body = error.error as unknown;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const fields: Record<string, string> = {};
    let nonField: string | null = null;
    const messages: string[] = [];
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      for (const [path, message] of flattenFieldMessages(value, key)) {
        messages.push(message);
        if (path === '__all__' || path === 'non_field_errors' || path === 'detail') nonField = nonField ? `${nonField} ${message}` : message;
        else fields[path] = fields[path] ? `${fields[path]} ${message}` : message;
      }
    }
    if (Object.keys(fields).length || nonField) {
      const message = nonField ?? ([...new Set(messages)].join(' ') || SAFE_FALLBACK);
      return { fields, summary: nonField, message, kind: 'validation' };
    }
  }
  return { fields: {}, summary: SAFE_FALLBACK, message: SAFE_FALLBACK, kind: 'unexpected' };
}

function flattenFieldMessages(value: unknown, path: string): Array<[string, string]> {
  if (Array.isArray(value)) return [...new Set(value.flatMap(item => flattenFieldMessages(item, path)))];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => flattenFieldMessages(item, `${path}.${key}`));
  return safeMessage(value) ? [[path, value]] : [];
}

export function applyApiValidationErrors(form: FormGroup, parsed: ParsedApiValidationError, fieldAliases: Record<string, string> = {}): string[] {
  const unmapped: string[] = [];
  for (const [name, message] of Object.entries(parsed.fields)) {
    const control = form.get(fieldAliases[name] ?? name);
    if (!control) { unmapped.push(message); continue; }
    clearApiValidationError(control);
    control.setErrors({ ...(control.errors ?? {}), api: message });
    control.markAsTouched();
  }
  form.updateValueAndValidity({ emitEvent: false });
  focusFirstInvalidControl(form);
  return unmapped;
}

export function clearApiValidationErrors(control: AbstractControl): void {
  if (control instanceof FormGroup) Object.values(control.controls).forEach(clearApiValidationErrors);
  clearApiValidationError(control);
}

/** Clear only one server-provided error while retaining client and other API errors. */
export function clearApiValidationError(control: AbstractControl): void {
  if (!control.errors?.['api']) return;
  const { api: _api, ...remaining } = control.errors;
  control.setErrors(Object.keys(remaining).length ? remaining : null);
}

export function clearApiValidationErrorForField(form: FormGroup, name: string): void {
  const control = form.get(name);
  if (control) clearApiValidationError(control);
}

export function focusFirstInvalidControl(form: FormGroup): void {
  const name = Object.keys(form.controls).find(key => form.get(key)?.invalid);
  if (!name || typeof document === 'undefined') return;
  queueMicrotask(() => (document.querySelector(`[formControlName="${name}"], [data-form-control-name="${name}"]`) as HTMLElement | null)?.focus());
}
