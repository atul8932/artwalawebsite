import type { AdminRole } from '@/types/domain';

const RANK: Record<AdminRole, number> = { VIEWER: 0, SUPPORT: 1, ADMIN: 2, OWNER: 3 };

/** Least-privilege permission map. VIEWER sees aggregates only (no personal data). */
export const PERMISSIONS = {
  'dashboard:view': 'VIEWER',
  'students:view': 'SUPPORT',
  'leads:view': 'SUPPORT',
  'payments:view': 'SUPPORT',
  'notifications:resend': 'SUPPORT',
  'enrollments:provision': 'SUPPORT',
  'data:export': 'ADMIN',
  'batches:view': 'VIEWER',
  'batches:manage': 'ADMIN',
  'content:manage': 'ADMIN',
  'payments:reconcile': 'ADMIN',
  'payments:resolve-review': 'OWNER',
  'refunds:create': 'OWNER',
  'enrollments:manual': 'OWNER',
  'admins:manage': 'OWNER',
  'security:manage': 'OWNER',
} as const satisfies Record<string, AdminRole>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: AdminRole, perm: Permission): boolean {
  return RANK[role] >= RANK[PERMISSIONS[perm]];
}

/** Roles that must have MFA when MFA is enforced. */
export function isPrivileged(role: AdminRole) {
  return role === 'OWNER' || role === 'ADMIN';
}
