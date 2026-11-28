import { StaffRoleCode } from './staff-management.types';

export const STAFF_ROLE_LABELS: Record<StaffRoleCode, string> = {
  CRM_ADMIN: 'Administrator',
  CRM_MANAGER: 'Manager',
  CRM_VIEWER: 'Viewer',
};

export function staffRoleLabel(role: string | null | undefined): string {
  if (!role) return 'No active CRM role';
  return STAFF_ROLE_LABELS[role as StaffRoleCode] ?? role;
}
