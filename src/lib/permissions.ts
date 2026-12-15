import type { Permission, User } from "@/context/auth-context"

/**
 * Frontend mirror of the backend permission catalog
 * (backend: src/permissions.rs, `keys`). Use these constants
 * instead of magic strings when gating routes or UI.
 */
export const PERMISSIONS = {
  USERS: {
    CREATE: "users.create",
    READ: "users.read",
    UPDATE: "users.update",
    DELETE: "users.delete",
  },
  ROLES: {
    READ: "roles.read",
    MANAGE: "roles.manage",
  },
  PERMISSIONS: {
    READ: "permissions.read",
    MANAGE: "permissions.manage",
  },
  FILES: {
    READ: "files.read",
    DELETE: "files.delete",
  },
  SETTINGS: {
    READ: "settings.read",
    MANAGE: "settings.manage",
  },
  ORGANISATION: {
    READ: "organisation.read",
    MANAGE: "organisation.manage",
  },
  AUDIT: {
    READ: "audit.read",
  },
  EMPLOYEES: {
    READ: "employees.read",
    MANAGE: "employees.manage",
    READ_SENSITIVE: "employees.read_sensitive",
    APPROVE: "employees.approve",
  },
  CONTRACTS: {
    READ: "contracts.read",
    MANAGE: "contracts.manage",
    REVIEW: "contracts.review",
    APPROVE: "contracts.approve",
  },
  LEAVE: {
    READ: "leave.read",
    MANAGE: "leave.manage",
    APPROVE: "leave.approve",
    CONFIGURE: "leave.configure",
  },
  SHIFTS: {
    READ: "shifts.read",
    MANAGE: "shifts.manage",
    APPROVE: "shifts.approve",
    CONFIGURE: "shifts.configure",
  },
  ATTENDANCE: {
    READ: "attendance.read",
    MANAGE: "attendance.manage",
    APPROVE: "attendance.approve",
  },
  EXITS: {
    READ: "exits.read",
    MANAGE: "exits.manage",
    APPROVE: "exits.approve",
  },
  PAYROLL: {
    READ: "payroll.read",
    MANAGE: "payroll.manage",
    APPROVE: "payroll.approve",
  },
  APPROVALS: {
    CONFIGURE: "approvals.configure",
  },
} as const

/**
 * Membership check mirroring the backend PermissionsGuard: the admin role
 * bypasses permission checks entirely, everyone else must hold the permission.
 */
export function hasPermission(
  user: User | null,
  permission: Permission
): boolean {
  if (!user) return false
  if (user.role === "admin") return true
  return user.permissions.includes(permission)
}

export function hasEveryPermission(
  user: User | null,
  permissions: Permission[]
): boolean {
  return permissions.every((permission) => hasPermission(user, permission))
}

/** Group flat permission names by their domain prefix (e.g. "users"). */
export function groupPermissionsByDomain<T extends { name: string }>(
  permissions: T[]
): Record<string, T[]> {
  return permissions.reduce<Record<string, T[]>>((groups, permission) => {
    const domain = permission.name.split(".")[0] ?? "other"
    ;(groups[domain] ??= []).push(permission)
    return groups
  }, {})
}
