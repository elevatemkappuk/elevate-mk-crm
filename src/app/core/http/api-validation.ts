import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';

export interface ParsedApiValidationError {
  fields: Record<string, string>;
  summary: string | null;
  /** Safe text for a form-level message when no visible control owns an error. */
  message: string;
  kind: 'validation' | 'permission' | 'network' | 'unexpected';
}

export interface ApiValidationStructureSnapshot {
  arrays: Record<string, readonly AbstractControl[]>;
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
        const segments = path.split('.');
        const last = segments[segments.length - 1];
        if (last === '__all__' || last === 'non_field_errors' || last === 'detail') {
          const ownerPath = segments.length > 1 ? segments.slice(0, -1).join('.') : '';
          if (!ownerPath) nonField = nonField ? `${nonField} ${message}` : message;
          else fields[ownerPath] = fields[ownerPath] ? `${fields[ownerPath]} ${message}` : message;
        } else fields[path] = fields[path] ? `${fields[path]} ${message}` : message;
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
  if (Array.isArray(value)) {
    const containsNestedObjects = value.some(item => item && typeof item === 'object');
    return [...new Set(value.flatMap((item, index) => flattenFieldMessages(item, containsNestedObjects ? `${path}.${index}` : path)))];
  }
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => flattenFieldMessages(item, `${path}.${key}`));
  return safeMessage(value) ? [[path, value]] : [];
}

export function captureApiValidationStructure(form: AbstractControl): ApiValidationStructureSnapshot {
  const arrays: Record<string, readonly AbstractControl[]> = {};
  captureArrayControls(form, '', arrays);
  return { arrays };
}

export function applyApiValidationErrors(form: AbstractControl, parsed: ParsedApiValidationError, fieldAliases: Record<string, string> = {}, snapshot?: ApiValidationStructureSnapshot): string[] {
  const unmapped: string[] = [];
  for (const [name, message] of Object.entries(parsed.fields)) {
    const path = resolveFieldAlias(name, fieldAliases);
    if (snapshot && isIndexedPathStale(form, path, snapshot)) { unmapped.push(message); continue; }
    const control = controlAtPath(form, path);
    if (!control) { unmapped.push(message); continue; }
    clearApiValidationError(control);
    control.setErrors({ ...(control.errors ?? {}), api: message });
    control.markAsTouched();
  }
  if (parsed.summary) form.setErrors({ ...(form.errors ?? {}), api: parsed.summary });
  form.updateValueAndValidity({ emitEvent: false });
  if (parsed.summary) form.setErrors({ ...(form.errors ?? {}), api: parsed.summary });
  focusFirstInvalidControl(form);
  return unmapped;
}

export function clearApiValidationErrors(control: AbstractControl): void {
  if (control instanceof FormGroup || control instanceof FormArray) Object.values(control.controls).forEach(clearApiValidationErrors);
  clearApiValidationError(control);
}

/** Clear only one server-provided error while retaining client and other API errors. */
export function clearApiValidationError(control: AbstractControl): void {
  if (!control.errors?.['api']) return;
  const { api: _api, ...remaining } = control.errors;
  control.setErrors(Object.keys(remaining).length ? remaining : null);
}

export function clearApiValidationErrorForField(form: AbstractControl, name: string): void {
  const control = controlAtPath(form, name);
  if (control) clearApiValidationError(control);
}

export function focusFirstInvalidControl(form: AbstractControl): void {
  const path = firstInvalidEnabledPath(form);
  if (!path || typeof document === 'undefined') return;
  queueMicrotask(() => {
    const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(path) : path.replace(/"/g, '\\"');
    const leaf = path.split('.').pop() ?? path;
    const element = document.querySelector(`[data-form-control-path="${escaped}"], [data-form-control-name="${escaped}"], [formControlName="${leaf}"]`) as HTMLElement | null;
    const styles = element ? getComputedStyle(element) : null;
    const hidden = !element || element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true' || !!element.closest('[hidden], [aria-hidden="true"]') || styles?.display === 'none' || styles?.visibility === 'hidden';
    if (element && !hidden && !element.hasAttribute('disabled') && !element.matches(':disabled') && element.getAttribute('aria-disabled') !== 'true') element.focus();
  });
}

function controlAtPath(root: AbstractControl, path: string): AbstractControl | null {
  if (!path) return root;
  return path.split('.').reduce<AbstractControl | null>((current, segment) => {
    if (!current) return null;
    if (current instanceof FormArray) return /^\d+$/.test(segment) ? current.at(Number(segment)) ?? null : null;
    if (current instanceof FormGroup) return current.controls[segment] ?? null;
    return null;
  }, root);
}

function captureArrayControls(control: AbstractControl, path: string, arrays: Record<string, readonly AbstractControl[]>): void {
  if (control instanceof FormArray) {
    arrays[path] = [...control.controls];
    control.controls.forEach((child, index) => captureArrayControls(child, path ? `${path}.${index}` : String(index), arrays));
    return;
  }
  if (control instanceof FormGroup) Object.entries(control.controls).forEach(([name, child]) => captureArrayControls(child, path ? `${path}.${name}` : name, arrays));
}

function isIndexedPathStale(form: AbstractControl, path: string, snapshot: ApiValidationStructureSnapshot): boolean {
  const segments = path.split('.');
  for (let index = 0; index < segments.length; index += 1) {
    if (!/^\d+$/.test(segments[index])) continue;
    const arrayPath = segments.slice(0, index).join('.');
    const expected = snapshot.arrays[arrayPath];
    if (!expected) return true;
    const current = controlAtPath(form, arrayPath);
    if (!(current instanceof FormArray) || current.length !== expected.length || current.controls.some((control, position) => control !== expected[position])) return true;
  }
  return false;
}

function resolveFieldAlias(path: string, aliases: Record<string, string>): string {
  if (aliases[path]) return aliases[path];
  for (const [alias, target] of Object.entries(aliases)) {
    const pattern = new RegExp(`^${alias.split('.').map(segment => segment === '*' ? '([^.]*)' : escapeRegExp(segment)).join('\\.')}$`);
    const match = path.match(pattern);
    if (match) {
      let index = 1;
      return target.split('.').map(segment => segment === '*' ? match[index++] : segment).join('.');
    }
  }
  return path;
}

function firstInvalidEnabledPath(control: AbstractControl, prefix = ''): string | null {
  if (control.disabled) return null;
  if (control instanceof FormGroup) {
    for (const [name, child] of Object.entries(control.controls)) {
      const path = firstInvalidEnabledPath(child, prefix ? `${prefix}.${name}` : name);
      if (path) return path;
    }
    return null;
  }
  if (control instanceof FormArray) {
    for (let index = 0; index < control.length; index += 1) {
      const path = firstInvalidEnabledPath(control.at(index), prefix ? `${prefix}.${index}` : String(index));
      if (path) return path;
    }
    return null;
  }
  return control.invalid ? prefix : null;
}

function escapeRegExp(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
