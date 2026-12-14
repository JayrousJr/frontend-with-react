import { gql } from "./api"
import { GET_USERS } from "./queries"
import {
  CREATE_USER,
  UPDATE_USER,
  DELETE_USER,
  ASSIGN_USER_ROLE,
  SET_USER_PERMISSIONS,
} from "./mutations"

// Types

type Role = {
  uniqueId: string
  name: string
  description: string
  /** What the role gives; asked for on the user page */
  permissions?: { uniqueId: string; name: string }[]
}

type Permission = {
  uniqueId: string
  name: string
  description: string
}

type Avatar = {
  uniqueId: string
  size: number
  uri: string
}

export type User = {
  uniqueId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  email: string
  firstName: string
  lastName: string
  role: Role
  /** The employee this account belongs to, for line manager and unit head approvals */
  employee: {
    uniqueId: string
    employeeNumber: string
    fullName: string
  } | null
  tenantId: string | null
  permissions: Permission[]
  allPermissions: Permission[]
  preferredLocale: string
  emailVerifiedAt: string | null
  avatar: Avatar | null
}

type PaginatedResponse<T> = {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

type PaginationInput = {
  page?: number
  limit?: number
}

type UserFilterInput = {
  uniqueId?: string
  isActive?: boolean
  email?: string
  firstName?: string
  lastName?: string
  role?: string
}

type UserOrderInput = {
  field?: string
  direction?: "ASC" | "DESC"
}

// Queries

export async function fetchUsers(
  pagination?: PaginationInput,
  filter?: UserFilterInput,
  orderBy?: UserOrderInput
): Promise<PaginatedResponse<User>> {
  const data = await gql<
    { getUsers: PaginatedResponse<User> },
    {
      pagination?: PaginationInput
      filter?: UserFilterInput
      orderBy?: UserOrderInput
    }
  >(GET_USERS, { pagination, filter, orderBy })
  return data.getUsers
}

export async function fetchUser(uniqueId: string): Promise<User> {
  const data = await gql<
    { getUsers: PaginatedResponse<User> },
    { filter: UserFilterInput }
  >(GET_USERS, { filter: { uniqueId } })
  return data.getUsers.data[0]
}

// Mutations

type UpdateUserInput = {
  uniqueId: string
  firstName?: string
  lastName?: string
  email?: string
  preferredLocale?: string
  avatarUniqueId?: string
}

type UserMutationResponse = {
  message: string
  data: User
}

export async function updateUser(
  input: UpdateUserInput
): Promise<UserMutationResponse> {
  const data = await gql<
    { updateUser: UserMutationResponse },
    { updateUserInput: UpdateUserInput }
  >(UPDATE_USER, { updateUserInput: input })
  return data.updateUser
}

export async function deleteUser(uniqueId: string): Promise<string> {
  const data = await gql<
    { deleteUser: { message: string } },
    { uniqueId: string }
  >(DELETE_USER, { uniqueId })
  return data.deleteUser.message
}

// Role / permission assignment — "roles.manage" and "permissions.manage"

type AssignUserRoleInput = {
  userUniqueId: string
  roleName: string
}

export async function assignUserRole(
  userUniqueId: string,
  roleName: string
): Promise<{ message: string }> {
  const data = await gql<
    { assignUserRole: { message: string } },
    { assignUserRoleInput: AssignUserRoleInput }
  >(ASSIGN_USER_ROLE, { assignUserRoleInput: { userUniqueId, roleName } })
  return data.assignUserRole
}

type SetUserPermissionsInput = {
  userUniqueId: string
  permissionNames: string[]
}

/** Replaces the user's direct permission grants (not role-derived ones). */
export async function setUserPermissions(
  userUniqueId: string,
  permissionNames: string[]
): Promise<{ message: string }> {
  const data = await gql<
    { setUserPermissions: { message: string } },
    { setUserPermissionsInput: SetUserPermissionsInput }
  >(SET_USER_PERMISSIONS, {
    setUserPermissionsInput: { userUniqueId, permissionNames },
  })
  return data.setUserPermissions
}

export type CreateUserInput = {
  /** Names come from the employee, and the account is linked to them */
  employeeUniqueId: string
  /** Defaults to the employee's work or personal email */
  email: string | null
  roleName: string | null
}

/** Adds an account for an employee; the server emails them a password. */
export async function createUser(
  input: CreateUserInput
): Promise<{ message: string; uniqueId: string }> {
  const data = await gql<
    {
      createUser: { message: string; data: { uniqueId: string } }
    },
    { createUserInput: CreateUserInput }
  >(CREATE_USER, { createUserInput: input })
  return {
    message: data.createUser.message,
    uniqueId: data.createUser.data.uniqueId,
  }
}
