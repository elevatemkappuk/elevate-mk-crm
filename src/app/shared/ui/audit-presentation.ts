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
  STAFF_ACCESS_REACTIVATED: 'Staff access restored',
  STAFF_ACCESS_ROLE_REVOKED: 'Staff role revoked',
  STAFF_ROLE_ASSIGNED: 'Staff role assigned',
  STAFF_ROLE_REACTIVATED: 'Staff role restored',
  STAFF_ROLE_REVOKED: 'Staff role revoked',
  STAFF_ADMIN_PROPOSAL_CREATED: 'Administrator access requested',
  STAFF_ADMIN_PROPOSAL_APPROVED: 'Administrator access approved',
  STAFF_ADMIN_PROPOSAL_REJECTED: 'Administrator access rejected',
  STAFF_ADMIN_PROPOSAL_CANCELLED: 'Administrator access request cancelled',
  STAFF_ADMIN_PROPOSAL_INVALIDATED: 'Administrator access request invalidated',
  STAFF_ADMIN_PROPOSAL_EFFECTED: 'Administrator access granted',
  STAFF_ADMIN_PROMOTION_EFFECTED: 'Administrator access granted',
  STAFF_ADMIN_INVITATION_ISSUED: 'Administrator invitation issued',
  STAFF_INVITATION_ISSUED: 'Staff invitation issued',
  STAFF_INVITATION_RESENT: 'Staff invitation resent',
  STAFF_INVITATION_CANCELLED: 'Staff invitation cancelled',
  STAFF_INVITATION_CANCELLED_LIFECYCLE: 'Staff invitation cancelled',
  STAFF_REACTIVATION_INVITATION_ISSUED: 'Staff reactivation invitation issued',
  STAFF_ONBOARDING_SUBMITTED: 'Staff onboarding submitted',
  STAFF_EMAIL_CHANGE_CANCELLED: 'Login email change cancelled',
  STAFF_PRIVACY_GRANT_AUTO_SUSPENDED: 'Privacy grant suspended',
  STAFF_ROLE_CHANGE_GRANT_SUSPENDED: 'Privacy grant suspended',
  ACCOUNT_DISABLED: 'Account disabled',
  ACCOUNT_DISABLED_LIFECYCLE: 'Account disabled',
  ACCOUNT_ENABLED_LIFECYCLE: 'Account enabled',
  STAFF_AUTHORIZATION_DENIED: 'Staff authorization denied',
  GOVERNANCE_AUTHORIZATION_DENIED: 'Governance authorization denied',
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
  PERSON_CREATED: 'Person created',
  PERSON_UPDATED: 'Person updated',
  PERSON_EXPORT: 'Person export generated',
  PERSON_EXPORT_GENERATED: 'Person export generated',
  PERSON_EXPORT_DENIED: 'Person export denied',
  PERSON_ARCHIVED: 'Person archived',
  PERSON_RESTORED: 'Person restored',
  MEMBERSHIP_CREATED: 'Membership created',
  MEMBERSHIP_ENDED: 'Membership ended',
  PROFESSIONAL_PROFILE_CREATED: 'Professional profile created',
  PROFESSIONAL_PROFILE_UPDATED: 'Professional profile updated',
  COMMUNITY_ACCOUNT_ACTIVATED: 'Community account activated',
  ATTENDANCE_RESTRICTION_IMPOSED: 'Attendance visibility restriction imposed',
  ATTENDANCE_RESTRICTION_REMOVED: 'Attendance visibility restriction removed',
  MARKETING_PREFERENCE_OPTED_IN: 'Marketing preference opted in',
  MARKETING_PREFERENCE_OPTED_OUT: 'Marketing preference opted out',
  LEGAL_HOLD_PLACED: 'Legal hold placed',
  LEGAL_HOLD_RELEASE_REQUESTED: 'Legal hold release requested',
  LEGAL_HOLD_RELEASE_CANCELLED: 'Legal hold release cancelled',
  LEGAL_HOLD_RELEASED: 'Legal hold released',
  CAPABILITY_PROPOSAL_CREATED: 'Privacy permission request created',
  CAPABILITY_PROPOSAL_APPROVED: 'Privacy permission request approved',
  CAPABILITY_PROPOSAL_REJECTED: 'Privacy permission request rejected',
  CAPABILITY_PROPOSAL_CANCELLED: 'Privacy permission request cancelled',
  CAPABILITY_PROPOSAL_EXPIRED: 'Privacy permission request expired',
  CAPABILITY_PROPOSAL_INVALIDATED: 'Privacy permission request invalidated',
  CAPABILITY_PERMISSION_MUTATED: 'Privacy permission changed',
  CAPABILITY_ASSIGNMENT_SUSPENDED: 'Privacy permission suspended',
  CAPABILITY_ASSIGNMENT_RESTORED: 'Privacy permission restored',
  CAPABILITY_EMERGENCY_REVOKED: 'Privacy permission revoked',
  CAPABILITY_EMERGENCY_RESTRICTED: 'Privacy permission restricted',
  CAPABILITY_EMERGENCY_SUSPENDED: 'Privacy permission suspended',
  PRIVACY_SUPERUSER_BYPASS: 'Privacy administrator override recorded',
  PRIVACY_PERSON_DISCLOSED: 'Protected Person data disclosed',
  CAPABILITY_RECOVERY_APPROVED: 'Privacy permission recovery approved',
  CAPABILITY_POLICY_BASELINED: 'Privacy policy baseline recorded',
  CAPABILITY_CATALOG_EXTENDED: 'Privacy capability catalogue extended',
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
  return KNOWN_AUDIT_LABELS[value] ?? neutralSystemLabel(value, 'outcome');
}

export function formatAuditValue(value: string | number | boolean | null | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return typeof value === 'string' ? (KNOWN_AUDIT_LABELS[value] ?? value) : String(value);
}

function neutralSystemLabel(value: string, kind: 'event' | 'outcome' = 'event'): string {
  return TECHNICAL_IDENTIFIER.test(value) ? `System ${kind} recorded` : value;
}
