import { describe, expect, it } from 'vitest';
import { formatAuditEventLabel, formatAuditOutcome, formatAuditReason, formatAuditValue } from './audit-presentation';

describe('audit presentation formatter', () => {
  it('maps known event and delivery identifiers', () => {
    expect(formatAuditEventLabel('staff_email_changed')).toBe('Login email changed');
    expect(formatAuditEventLabel('PASSWORD_RESET')).toBe('Password reset completed');
    expect(formatAuditOutcome('QUEUED')).toBe('Queued for delivery');
    expect(formatAuditEventLabel('STAFF_ACCESS_REACTIVATED')).toBe('Staff access restored');
    expect(formatAuditEventLabel('STAFF_ACCESS_ROLE_REVOKED')).toBe('Staff role revoked');
    expect(formatAuditEventLabel('STAFF_ROLE_REACTIVATED')).toBe('Staff role restored');
  });

  it('preserves genuine entered reasons and formats known system reasons', () => {
    expect(formatAuditReason('account_reactivated')).toBe('Account reactivated');
    expect(formatAuditReason('Reopened the account for the new rota')).toBe('Reopened the account for the new rota');
  });

  it('uses neutral wording for unknown technical identifiers', () => {
    expect(formatAuditOutcome('UNRECOGNISED_SYSTEM_STATE')).toBe('System outcome recorded');
    expect(formatAuditValue('UNKNOWN')).toBe('Unknown');
  });
});
