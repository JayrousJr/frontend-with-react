export const ROUTES = {
  // Authentication (full paths for navigation / API)
  LOGIN: "/auth/login",
  REGISTER: "/auth/register",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESET_PASSWORD: "/auth/reset-password",
  OAUTH_CALLBACK: "/auth/callback",

  // Dashboards
  HOME: "/",
  DASHBOARD: "/dashboard",
  USERS: "/users",
  USER_DETAILS: "/users/:uniqueId",
  ROLES: "/roles",
  SETTINGS: "/settings",
  SYSTEM_SETTINGS: "/system-settings",
  ORGANISATION: "/organisation",
  EMPLOYEES: "/employees",
  EMPLOYEE_NEW: "/employees/new",
  EMPLOYEE_DETAILS: "/employees/:uniqueId",
  EMPLOYEE_EDIT: "/employees/:uniqueId/edit",

  // Error
  NOT_FOUND: "/404",
  FORBIDDEN: "/403",
}

/**
 * Relative segments used inside the nested `path: "auth"` route group.
 * React Router resolves these relative to the parent — "login" under
 * path: "auth" becomes /auth/login.
 */
export const AUTH_ROUTES = {
  LOGIN: "login",
  REGISTER: "register",
  FORGOT_PASSWORD: "forgot-password",
  RESET_PASSWORD: "reset-password",
  OAUTH_CALLBACK: "callback",
}
