export const ME = `
query Me {
  me {
    uniqueId
    email
    firstName
    lastName
    role { name }
    preferredLocale
    allPermissions { name }
     avatar {
      uniqueId
      size
      uri
    }
  }
}`

export const MY_SESSIONS = `
query MySessions {
  mySessions {
    uniqueId
    userAgent
    ipAddress
    createdAt
    expiresAt
  }
}`

export const MY_PROFILE = `
query MyProfile {
  me {
    uniqueId
    isActive
    createdAt
    updatedAt
    email
    firstName
    lastName
    tenantId
    preferredLocale
    role {
      uniqueId
      name
      description
    }
    permissions {
      uniqueId
      name
      description
    }
    allPermissions {
      uniqueId
      name
      description
    }
    avatar {
      uniqueId
      size
      uri
    }
  }
}`

export const MY_PROFILE_PARTIAL = `
query MyProfilePartial {
  me {
    uniqueId
    isActive
    email
    firstName
    lastName
    preferredLocale
    role {
      uniqueId
      name
      description
    }
    avatar {
      uniqueId
      size
      uri
    }
  }
}`

export const GET_USERS = `
query GetUsers($pagination: PaginationInput, $filter: UserFilterInput, $orderBy: UserOrderInput) {
  getUsers(pagination: $pagination, filter: $filter, orderBy: $orderBy) {
    data {
      uniqueId
      isActive
      createdAt
      updatedAt
      email
      firstName
      lastName
      role {
        uniqueId
        name
        description
      }
      tenantId
      permissions {
        uniqueId
        name
        description
      }
      allPermissions {
        uniqueId
        name
        description
      }
      preferredLocale
      emailVerifiedAt
      avatar {
        uniqueId
        size
        uri
      }
    }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_ROLES = `
query GetRoles($pagination: PaginationInput, $filter: RoleFilterInput, $orderBy: RoleOrderInput) {
  getRoles(pagination: $pagination, filter: $filter, orderBy: $orderBy) {
    data {
      uniqueId
      isActive
      createdAt
      updatedAt
      name
      description
      permissions {
        uniqueId
        name
        description
      }
    }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_FILES = `
query GetFiles($pagination: PaginationInput, $filter: FileFilterInput, $orderBy: FileOrderInput) {
  getFiles(pagination: $pagination, filter: $filter, orderBy: $orderBy) {
    data {
      uniqueId
      size
      uri
    }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_FILE = `
query GetFile($uniqueId: String!) {
  getFile(uniqueId: $uniqueId) {
    uniqueId
    mimeType
    size
    uri
  }
}`

export const GET_ALL_PERMISSIONS = `
query GetAllPermissions {
  getAllPermissions {
    uniqueId
    isActive
    createdAt
    updatedAt
    name
    description
  }
}`
export const SUPPORTED_LOCALES = `
query Query {
  getSupportedLocales
}`

//  Notifications

export const GET_MY_NOTIFICATIONS = `
query GetMyNotifications($pagination: PaginationInput, $filter: NotificationFilterInput) {
  getMyNotifications(pagination: $pagination, filter: $filter) {
    data {
      uniqueId
      type
      titleKey
      messageKey
      params
      link
      readAt
      createdAt
    }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
    unreadCount
  }
}`
