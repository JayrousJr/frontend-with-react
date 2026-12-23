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
    employee { uniqueId }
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
        permissions {
          uniqueId
          name
        }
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
      employee {
        uniqueId
        employeeNumber
        fullName
      }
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

// Organisation structure (backend/src/organisation)

const ORG_UNIT_FIELDS = `
  uniqueId
  code
  name
  description
  type { uniqueId name level isLegalEntity }
  parent { uniqueId code name }
  costCentre { uniqueId code name }
  effectiveFrom
  effectiveTo
  isOpen
  childCount
  positionCount
  approvedHeadcount
`

const POSITION_FIELDS = `
  uniqueId
  code
  title
  description
  orgUnit { uniqueId code name }
  reportsTo { uniqueId code name }
  costCentre { uniqueId code name }
  cadre { uniqueId code name }
  salaryGrade { uniqueId name scaleCode scaleName }
  approvedHeadcount
  effectiveFrom
  effectiveTo
  isOpen
  isUnitHead
  directReportCount
  filledCount
`

export const GET_ORG_UNIT_TYPES = `
query GetOrgUnitTypes {
  getOrgUnitTypes {
    uniqueId
    name
    description
    level
    isLegalEntity
    isActive
    unitCount
  }
}`

export const GET_ORG_UNITS = `
query GetOrgUnits($pagination: PaginationInput, $filter: OrgUnitFilterInput) {
  getOrgUnits(pagination: $pagination, filter: $filter) {
    data { ${ORG_UNIT_FIELDS} }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_ORG_UNIT = `
query GetOrgUnit($uniqueId: String!) {
  getOrgUnit(uniqueId: $uniqueId) {
    ${ORG_UNIT_FIELDS}
    path { uniqueId code name }
  }
}`

export const GET_POSITIONS = `
query GetPositions($pagination: PaginationInput, $filter: PositionFilterInput) {
  getPositions(pagination: $pagination, filter: $filter) {
    data { ${POSITION_FIELDS} }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_COST_CENTRES = `
query GetCostCentres($pagination: PaginationInput, $filter: CostCentreFilterInput) {
  getCostCentres(pagination: $pagination, filter: $filter) {
    data {
      uniqueId
      code
      name
      description
      isActive
      usageCount
    }
    total
    page
    limit
    totalPages
    hasNextPage
    hasPrevPage
  }
}`

export const GET_ORGANISATION_OPTIONS = `
query GetOrganisationOptions {
  getOrgUnitOptions { uniqueId code name }
  getPositionOptions { uniqueId code name }
  getCostCentreOptions { uniqueId code name }
  getCadreOptions { uniqueId code name }
  getSalaryGradeOptions { uniqueId name scaleCode scaleName }
  getOrgUnitTypes { uniqueId name level isActive }
}`

export const GET_AUDIT_LOGS = `
query GetAuditLogs($entity: String!, $uniqueId: String!, $pagination: PaginationInput) {
  getAuditLogs(entity: $entity, uniqueId: $uniqueId, pagination: $pagination) {
    data {
      action
      changes
      actorUniqueId
      actorName
      createdAt
    }
    total
  }
}`

// Employees

const EMPLOYEE_ROW_FIELDS = `
  uniqueId
  employeeNumber
  firstName
  middleName
  lastName
  preferredName
  fullName
  status
  employmentType
  hireDate
  endDate
  phone
  workEmail
  workStatus
  position { uniqueId code name }
  orgUnit { uniqueId code name }
`

export const GET_EMPLOYEES = `
query GetEmployees($filter: EmployeeFilterInput, $pagination: PaginationInput, $sort: EmployeeSort) {
  getEmployees(filter: $filter, pagination: $pagination, sort: $sort) {
    data { ${EMPLOYEE_ROW_FIELDS} }
    total
    page
    limit
  }
}`

export const GET_EMPLOYEE = `
query GetEmployee($uniqueId: String!) {
  getEmployee(uniqueId: $uniqueId) {
    ${EMPLOYEE_ROW_FIELDS}
    dateOfBirth
    gender
    maritalStatus
    nationality
    nidaNumber
    passportNumber
    tin
    pensionScheme
    pensionNumber
    heslbIndexNumber
    identifiersMasked
    personalEmail
    residentialAddress
    postalAddress
    homeWard { uniqueId name council district districtUniqueId region regionUniqueId }
    bankName
    bankBranch
    bankAccountName
    bankAccountNumber
    heslbBeneficiary
    employmentUniqueId
    probationEndDate
    confirmationDate
    workLocation { uniqueId code name }
    costCentre { uniqueId code name }
    retirementDate
    employer { uniqueId code name }
    manager { uniqueId employeeNumber fullName }
    createdAt
    updatedAt
  }
  getEmployments(employeeUniqueId: $uniqueId) {
    uniqueId
    employmentType
    hireDate
    probationEndDate
    endDate
    separationReason
    separationNote
    confirmationDate
    workLocation { uniqueId code name }
    costCentre { uniqueId code name }
    isCurrent
    assignments {
      uniqueId
      kind
      reason
      position { uniqueId code name }
      orgUnit { uniqueId code name }
      effectiveFrom
      effectiveTo
      note
      appointmentAuthority
      isCurrent
    }
  }
  getEmployeeContacts(employeeUniqueId: $uniqueId) {
    uniqueId
    name
    relationship
    phone
    email
    address
    isEmergencyContact
    isNextOfKin
  }
}`

export const FIND_EMPLOYEE_DUPLICATES = `
query FindEmployeeDuplicates($input: DuplicateCheckInput!) {
  findEmployeeDuplicates(input: $input) {
    employee { uniqueId employeeNumber fullName }
    status
    reasons
  }
}`

export const GET_EMPLOYEE_OPTIONS = `
query GetEmployeeOptions {
  getOrgUnitOptions { uniqueId code name }
  getPositionOptions { uniqueId code name }
  getWorkLocationOptions { uniqueId code name }
  getCostCentreOptions { uniqueId code name }
}`
