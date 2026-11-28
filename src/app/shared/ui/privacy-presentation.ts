export const PRIVACY_PERMISSION_ORDER = [
  'PERSON_CONTACT_READ',
  'PERSON_DEMOGRAPHIC_READ',
  'PERSON_EXPORT',
  'PERSON_RESTRICTED_ACCESS',
  'PRIVACY_AUDIT_READ',
  'STAFF_CAPABILITY_ADMIN',
  'LEGAL_HOLD_ADMIN',
] as const;

const PRIVACY_PERMISSION_LABELS: Record<string, string> = {
  PERSON_CONTACT_READ: 'View contact information',
  PERSON_DEMOGRAPHIC_READ: 'View demographic information',
  PERSON_EXPORT: 'Export People information',
  PERSON_RESTRICTED_ACCESS: 'Exceptional restricted access',
  PRIVACY_AUDIT_READ: 'View privacy audit history',
  STAFF_CAPABILITY_ADMIN: 'Manage staff permissions',
  LEGAL_HOLD_ADMIN: 'Manage legal holds',
};

export function privacyPermissionLabel(code: string, fallback?: string): string {
  return PRIVACY_PERMISSION_LABELS[code] ?? fallback ?? code.replaceAll('_', ' ').toLowerCase().replace(/^./, value => value.toUpperCase());
}

export function orderPrivacyPermissions<T extends { capability?: string; code?: string }>(items: readonly T[]): T[] {
  const rank = new Map<string, number>(PRIVACY_PERMISSION_ORDER.map((code, index) => [code, index]));
  return [...items].sort((left, right) => (rank.get(left.capability ?? left.code ?? '') ?? PRIVACY_PERMISSION_ORDER.length) - (rank.get(right.capability ?? right.code ?? '') ?? PRIVACY_PERMISSION_ORDER.length));
}
