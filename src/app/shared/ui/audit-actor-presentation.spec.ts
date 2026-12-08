import { formatAuditActor } from './audit-actor-presentation';

describe('formatAuditActor', () => {
  it('prefers an authorised display name over email', () => {
    expect(formatAuditActor({ display_name: 'Ada Lovelace', email: 'ada@example.invalid' })).toBe('Ada Lovelace');
  });

  it('falls back to email without inferring a name', () => {
    expect(formatAuditActor({ email: 'ada@example.invalid' })).toBe('ada@example.invalid');
  });

  it('uses privacy-safe fallbacks for restricted and system actors', () => {
    expect(formatAuditActor({ email: 'private@example.invalid', contact_restricted: true })).toBe('Restricted user');
    expect(formatAuditActor({ kind: 'SYSTEM', email: null })).toBe('System activity');
    expect(formatAuditActor(null)).toBe('System activity');
  });
});
