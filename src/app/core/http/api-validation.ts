import { HttpErrorResponse } from '@angular/common/http';

export interface ParsedApiValidationError {
  fields: Record<string, string>;
  summary: string | null;
  kind: 'validation' | 'permission' | 'network' | 'unexpected';
}

const SAFE_FALLBACK = 'The request could not be completed. Review the highlighted fields and try again.';
const TECHNICAL_MESSAGE = /constraint|exception|traceback|integrity|stack trace|syntax error|sqlstate|password|token|secret/i;

function safeMessage(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 300 && !TECHNICAL_MESSAGE.test(value);
}

export function parseApiValidationError(error: unknown): ParsedApiValidationError {
  if (!(error instanceof HttpErrorResponse)) return { fields: {}, summary: SAFE_FALLBACK, kind: 'unexpected' };
  if (error.status === 401) return { fields: {}, summary: 'Your session has expired. Sign in again and retry.', kind: 'permission' };
  if (error.status === 403) return { fields: {}, summary: 'You do not have permission to make this change.', kind: 'permission' };
  if (error.status === 404) return { fields: {}, summary: 'The requested resource could not be found or is no longer available.', kind: 'unexpected' };
  if (error.status === 409) return { fields: {}, summary: 'The record changed elsewhere. Reload the latest version and retry.', kind: 'validation' };
  if (error.status === 429) return { fields: {}, summary: 'Too many requests were made. Wait a moment and try again.', kind: 'unexpected' };
  if (error.status >= 500) return { fields: {}, summary: 'The server could not complete the request. Try again later.', kind: 'unexpected' };
  if (error.status === 0) return { fields: {}, summary: 'The request could not reach the server. Check your connection and try again.', kind: 'network' };
  const body = error.error as unknown;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const fields: Record<string, string> = {};
    let nonField: string | null = null;
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      const messages = Array.isArray(value) ? value : [value];
      const message = messages.find(safeMessage);
      if (!safeMessage(message)) continue;
      if (key === '__all__' || key === 'non_field_errors' || key === 'detail') nonField = message;
      else fields[key] = message;
    }
    if (Object.keys(fields).length || nonField) return { fields, summary: nonField, kind: 'validation' };
  }
  return { fields: {}, summary: SAFE_FALLBACK, kind: 'unexpected' };
}
