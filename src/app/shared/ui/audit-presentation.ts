const KNOWN_AUDIT_LABELS: Record<string, string> = {
  staff_email_changed: 'Login email changed',
  STAFF_EMAIL_CHANGED: 'Login email changed',
  staff_email_change_requested: 'Login email change requested',
  STAFF_EMAIL_CHANGE_REQUESTED: 'Login email change requested',
  password_reset: 'Password reset completed',
  PASSWORD_RESET: 'Password reset completed',
  password_reset_requested: 'Password reset requested',
  ADMINISTRATIVE_PASSWORD_RESET_REQUESTED: 'Password reset requested',
  account_reactivated: 'Account reactivated',
  ACCOUNT_REENABLED: 'Account enabled',
  staff_deactivated: 'Staff access deactivated',
  STAFF_ACCESS_DEACTIVATED: 'Staff access deactivated',
  CREDENTIALS_REVOKED: 'Sessions and credentials revoked',
  QUEUED: 'Queued for delivery',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  INVALIDATED: 'Invalidated',
  EFFECTED: 'Completed',
  UNKNOWN: 'Unknown',
  OPTED_IN: 'Opted in',
  OPTED_OUT: 'Opted out',
  COMMUNITY_JOIN: 'Community registration',
  COMMUNITY_PLATFORM: 'Community platform',
  ACTIVE: 'Active',
};

const TECHNICAL_IDENTIFIER = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$|^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;

export function formatAuditEventLabel(value: unknown, fallback?: string | null): string {
  if (typeof value !== 'string' || !value) return fallback || 'Recorded audit event';
  return KNOWN_AUDIT_LABELS[value] ?? (fallback || neutralSystemLabel(value));
}

export function formatAuditReason(value: string | null | undefined): string | null {
  if (!value) return null;
  return KNOWN_AUDIT_LABELS[value] ?? value;
}

export function formatAuditOutcome(value: string | null | undefined): string | null {
  if (!value) return null;
  return KNOWN_AUDIT_LABELS[value] ?? neutralSystemLabel(value);
}

export function formatAuditValue(value: string | number | boolean | null | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return typeof value === 'string' ? (KNOWN_AUDIT_LABELS[value] ?? value) : String(value);
}

function neutralSystemLabel(value: string): string {
  return TECHNICAL_IDENTIFIER.test(value) ? `System event (${value})` : value;
}
