//  Auth (GraphQL)

export const REGISTER_USER = `
mutation RegisterUser($registerUserInput: RegisterUserInput!) {
  registerUser(registerUserInput: $registerUserInput) {
    uniqueId
    email
    firstName
    lastName
  }
}`

export const VERIFY_EMAIL = `
mutation VerifyEmail($token: String!) {
  verifyEmail(token: $token) {
    uniqueId
    email
    firstName
    lastName
  }
}`

export const FORGOT_PASSWORD = `
mutation ForgotPassword($email: String!) {
  forgotPassword(email: $email)
}`

export const RESET_PASSWORD = `
mutation ResetPassword($token: String!, $password: String!) {
  resetPassword(token: $token, password: $password)
}`

export const CHANGE_PASSWORD = ` 
mutation ChangePassword($currentPassword: String!, $newPassword: String!) {
  changePassword(currentPassword: $currentPassword, newPassword: $newPassword) {
    message
  }
}

  `

export const RESEND_VERIFICATION = `
mutation ResendVerification($email: String!) {
  resendVerification(email: $email)
}`

export const REVOKE_SESSION = `
mutation RevokeSession($uniqueId: String!) {
  revokeSession(uniqueId: $uniqueId)
}`

//  Users

export const CREATE_USER = `
mutation CreateUser($createUserInput: CreateUserInput!) {
  createUser(createUserInput: $createUserInput) {
    message
    data {
      uniqueId
      email
      firstName
      lastName
      role {
        uniqueId
        name
      }
      allPermissions {
        uniqueId
        name
      }
    }
  }
}`

export const UPDATE_USER = `
mutation UpdateUser($updateUserInput: UpdateUserInput!) {
  updateUser(updateUserInput: $updateUserInput) {
    message
  }
}`

export const DELETE_USER = `
mutation DeleteUser($uniqueId: String!) {
  deleteUser(uniqueId: $uniqueId) {
    message
  }
}`

export const ASSIGN_USER_ROLE = `
mutation AssignUserRole($assignUserRoleInput: AssignUserRoleInput!) {
  assignUserRole(assignUserRoleInput: $assignUserRoleInput) {
    message
    data {
      uniqueId
      email
      firstName
      lastName
      role {
        uniqueId
        name
      }
    }
  }
}`

export const SET_USER_PERMISSIONS = `
mutation SetUserPermissions($setUserPermissionsInput: SetUserPermissionsInput!) {
  setUserPermissions(setUserPermissionsInput: $setUserPermissionsInput) {
    message
    data {
      uniqueId
      email
      allPermissions {
        uniqueId
        name
      }
    }
  }
}`

//  Roles

export const CREATE_ROLE = `
mutation CreateRole($createRoleInput: CreateRoleInput!) {
  createRole(createRoleInput: $createRoleInput) {
    message
    data {
      uniqueId
      name
      description
      permissions {
        uniqueId
        name
      }
    }
  }
}`

export const UPDATE_ROLE = `
mutation UpdateRole($updateRoleInput: UpdateRoleInput!) {
  updateRole(updateRoleInput: $updateRoleInput) {
    message
    data {
      uniqueId
      name
      description
      permissions {
        uniqueId
        name
      }
    }
  }
}`

export const DELETE_ROLE = `
mutation DeleteRole($uniqueId: String!) {
  deleteRole(uniqueId: $uniqueId) {
    message
  }
}`

//  Files

export const DELETE_FILE = `
mutation DeleteFile($uniqueId: String!) {
  deleteFile(uniqueId: $uniqueId)
}`

//  Notifications

export const MARK_NOTIFICATION_READ = `
mutation MarkNotificationRead($uniqueId: String!) {
  markNotificationRead(uniqueId: $uniqueId) {
    data {
      uniqueId
      readAt
    }
    message
  }
}`

export const MARK_ALL_NOTIFICATIONS_READ = `
mutation MarkAllNotificationsRead {
  markAllNotificationsRead {
    message
  }
}`

// Organisation structure (backend/src/organisation)

export const CREATE_ORG_UNIT_TYPE = `
mutation CreateOrgUnitType($input: CreateOrgUnitTypeInput!) {
  createOrgUnitType(input: $input) { message data { uniqueId } }
}`

export const UPDATE_ORG_UNIT_TYPE = `
mutation UpdateOrgUnitType($input: UpdateOrgUnitTypeInput!) {
  updateOrgUnitType(input: $input) { message data { uniqueId } }
}`

export const DELETE_ORG_UNIT_TYPE = `
mutation DeleteOrgUnitType($uniqueId: String!) {
  deleteOrgUnitType(uniqueId: $uniqueId) { message }
}`

export const CREATE_COST_CENTRE = `
mutation CreateCostCentre($input: CreateCostCentreInput!) {
  createCostCentre(input: $input) { message data { uniqueId } }
}`

export const UPDATE_COST_CENTRE = `
mutation UpdateCostCentre($input: UpdateCostCentreInput!) {
  updateCostCentre(input: $input) { message data { uniqueId } }
}`

export const DELETE_COST_CENTRE = `
mutation DeleteCostCentre($uniqueId: String!) {
  deleteCostCentre(uniqueId: $uniqueId) { message }
}`

export const CREATE_ORG_UNIT = `
mutation CreateOrgUnit($input: CreateOrgUnitInput!) {
  createOrgUnit(input: $input) { message data { uniqueId } }
}`

export const UPDATE_ORG_UNIT = `
mutation UpdateOrgUnit($input: UpdateOrgUnitInput!) {
  updateOrgUnit(input: $input) { message data { uniqueId } }
}`

export const CLOSE_ORG_UNIT = `
mutation CloseOrgUnit($uniqueId: String!, $effectiveTo: Date!) {
  closeOrgUnit(uniqueId: $uniqueId, effectiveTo: $effectiveTo) { message data { uniqueId } }
}`

export const REOPEN_ORG_UNIT = `
mutation ReopenOrgUnit($uniqueId: String!) {
  reopenOrgUnit(uniqueId: $uniqueId) { message data { uniqueId } }
}`

export const DELETE_ORG_UNIT = `
mutation DeleteOrgUnit($uniqueId: String!) {
  deleteOrgUnit(uniqueId: $uniqueId) { message }
}`

export const CREATE_POSITION = `
mutation CreatePosition($input: CreatePositionInput!) {
  createPosition(input: $input) { message data { uniqueId } }
}`

export const UPDATE_POSITION = `
mutation UpdatePosition($input: UpdatePositionInput!) {
  updatePosition(input: $input) { message data { uniqueId } }
}`

export const CLOSE_POSITION = `
mutation ClosePosition($uniqueId: String!, $effectiveTo: Date!) {
  closePosition(uniqueId: $uniqueId, effectiveTo: $effectiveTo) { message data { uniqueId } }
}`

export const REOPEN_POSITION = `
mutation ReopenPosition($uniqueId: String!) {
  reopenPosition(uniqueId: $uniqueId) { message data { uniqueId } }
}`

export const DELETE_POSITION = `
mutation DeletePosition($uniqueId: String!) {
  deletePosition(uniqueId: $uniqueId) { message }
}`

// Employees

export const CREATE_EMPLOYEE = `
mutation CreateEmployee($input: CreateEmployeeInput!) {
  createEmployee(input: $input) { message data { uniqueId } }
}`

export const UPDATE_EMPLOYEE = `
mutation UpdateEmployee($input: UpdateEmployeeInput!) {
  updateEmployee(input: $input) { message data { uniqueId } }
}`

export const DELETE_EMPLOYEE = `
mutation DeleteEmployee($uniqueId: String!) {
  deleteEmployee(uniqueId: $uniqueId) { message }
}`

export const RECORD_MOVEMENT = `
mutation RecordMovement($input: MovementInput!) {
  recordMovement(input: $input) { message data { uniqueId } }
}`

export const END_ACTING_ASSIGNMENT = `
mutation EndActingAssignment($uniqueId: String!, $effectiveTo: Date!) {
  endActingAssignment(uniqueId: $uniqueId, effectiveTo: $effectiveTo) { message data { uniqueId } }
}`

export const CANCEL_ASSIGNMENT = `
mutation CancelAssignment($uniqueId: String!) {
  cancelAssignment(uniqueId: $uniqueId) { message data { uniqueId } }
}`

export const SEPARATE_EMPLOYEE = `
mutation SeparateEmployee($input: SeparationInput!) {
  separateEmployee(input: $input) { message data { uniqueId } }
}`

export const CANCEL_SEPARATION = `
mutation CancelSeparation($employeeUniqueId: String!) {
  cancelSeparation(employeeUniqueId: $employeeUniqueId) { message data { uniqueId } }
}`

export const REHIRE_EMPLOYEE = `
mutation RehireEmployee($input: RehireInput!) {
  rehireEmployee(input: $input) { message data { uniqueId } }
}`

export const UPDATE_EMPLOYMENT = `
mutation UpdateEmployment($input: UpdateEmploymentInput!) {
  updateEmployment(input: $input) { message data { uniqueId } }
}`

export const CREATE_EMPLOYEE_CONTACT = `
mutation CreateEmployeeContact($input: CreateEmployeeContactInput!) {
  createEmployeeContact(input: $input) { message data { uniqueId } }
}`

export const UPDATE_EMPLOYEE_CONTACT = `
mutation UpdateEmployeeContact($input: UpdateEmployeeContactInput!) {
  updateEmployeeContact(input: $input) { message data { uniqueId } }
}`

export const DELETE_EMPLOYEE_CONTACT = `
mutation DeleteEmployeeContact($uniqueId: String!) {
  deleteEmployeeContact(uniqueId: $uniqueId) { message }
}`
