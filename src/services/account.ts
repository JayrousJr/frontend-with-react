import { gql, api } from "./api"
import { MY_PROFILE, MY_SESSIONS, SUPPORTED_LOCALES } from "./queries"
import { CHANGE_PASSWORD, REVOKE_SESSION, UPDATE_USER } from "./mutations"

// -- Types --

export type ProfileRole = {
  uniqueId: string
  name: string
  description: string
}

export type ProfilePermission = {
  uniqueId: string
  name: string
  description: string
}

export type ProfileAvatar = {
  uniqueId: string
  size: number
  uri: string
}

export type Profile = {
  uniqueId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  email: string
  firstName: string
  lastName: string
  tenantId: string | null
  preferredLocale: string
  role: ProfileRole
  permissions: ProfilePermission[]
  allPermissions: ProfilePermission[]
  avatar: ProfileAvatar | null
}

export type Session = {
  uniqueId: string
  userAgent: string
  ipAddress: string
  createdAt: string
  expiresAt: string
}

// -- Queries --

type MyProfileResponse = {
  me: Profile
}

export async function fetchMyProfile(): Promise<MyProfileResponse> {
  return gql<MyProfileResponse>(MY_PROFILE)
}

type MySessionsResponse = {
  mySessions: Session[]
}

export async function fetchMySessions(): Promise<Session[]> {
  const data = await gql<MySessionsResponse>(MY_SESSIONS)
  return data.mySessions
}

export async function fetchSupportedLocales(): Promise<string[]> {
  const data = await gql<{ getSupportedLocales: string[] }>(SUPPORTED_LOCALES)
  return data.getSupportedLocales
}

// -- Mutations --

type UpdateProfileInput = {
  uniqueId: string
  firstName?: string
  lastName?: string
  email?: string
  preferredLocale?: string
  avatarUniqueId?: string
}
export async function updateProfile(input: UpdateProfileInput): Promise<any> {
  return await gql(UPDATE_USER, { updateUserInput: input })
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  return await gql(CHANGE_PASSWORD, { currentPassword, newPassword })
}

export async function revokeSession(uniqueId: string): Promise<void> {
  await gql(REVOKE_SESSION, { uniqueId })
}

/** Matches the backend's MAX_FILE_SIZE (storage.constants.ts) so the client
 *  rejects oversized files before spending an upload on them. */
export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024

export async function uploadAvatar(
  file: File,
  options?: {
    /** Receives 0–100 as the body uploads. */
    onProgress?: (percent: number) => void
    signal?: AbortSignal
  }
): Promise<{ uniqueId: string }> {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("folder", "images/profiles")
  const { data } = await api.post<{ data: { uniqueId: string } }>(
    "/files/upload",
    formData,
    {
      signal: options?.signal,
      onUploadProgress: (event) => {
        if (!options?.onProgress || !event.total) return
        options.onProgress(Math.round((event.loaded * 100) / event.total))
      },
    }
  )
  return data.data
}
