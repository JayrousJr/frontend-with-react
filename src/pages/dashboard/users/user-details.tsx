import { useEffect, useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { ArrowLeftIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { assignUserRole, type User } from "@/services/users"
import { setUserEmployee } from "@/services/approvals"
import { EmployeePicker } from "@/components/employee-picker"
import { employeePath } from "../employees/utils"
import { UserPermissionsCard } from "./user-permissions"
import {
  fetchRoles,
  fetchAllPermissions,
  type Role,
  type PermissionEntity,
} from "@/services/roles"

type LoaderData = { user: User }

/**
 * Which employee the account belongs to. Line manager and unit head
 * approval steps reach people through this link.
 */
function EmployeeLinkCard({
  user,
  onSaved,
}: {
  user: User
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState("")
  const [busy, setBusy] = useState(false)

  async function save(employee: string | null) {
    setBusy(true)
    try {
      toast.success(await setUserEmployee(user.uniqueId, employee))
      setChosen("")
      onSaved()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("usersPage.employee.title")}</CardTitle>
        <CardDescription>{t("usersPage.employee.text")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {user.employee ? (
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={employeePath(user.employee.uniqueId)}
              className="font-medium hover:underline"
            >
              {user.employee.fullName}
            </Link>
            <span className="font-mono text-sm text-muted-foreground">
              {user.employee.employeeNumber}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void save(null)}
            >
              {t("usersPage.employee.unlink")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("usersPage.employee.none")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-80 max-w-full">
            <EmployeePicker
              id="user-employee"
              value={chosen}
              onChange={setChosen}
              exclude={user.employee ? [user.employee.uniqueId] : undefined}
            />
          </div>
          <Button disabled={busy || !chosen} onClick={() => void save(chosen)}>
            {user.employee
              ? t("usersPage.employee.change")
              : t("usersPage.employee.link")}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

const UserDetailsPage = () => {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const { user } = useLoaderData() as LoaderData
  const revalidator = useRevalidator()

  const canManageRoles = hasPermission(currentUser, PERMISSIONS.ROLES.MANAGE)
  const canLinkEmployee =
    hasPermission(currentUser, PERMISSIONS.USERS.UPDATE) ||
    hasPermission(currentUser, PERMISSIONS.APPROVALS.CONFIGURE)
  const canManagePermissions = hasPermission(
    currentUser,
    PERMISSIONS.PERMISSIONS.MANAGE
  )
  const canReadRoles = hasPermission(currentUser, PERMISSIONS.ROLES.READ)
  const canReadPermissions = hasPermission(
    currentUser,
    PERMISSIONS.PERMISSIONS.READ
  )

  const [roles, setRoles] = useState<Role[]>([])
  const [allPermissions, setAllPermissions] = useState<PermissionEntity[]>([])
  const [selectedRole, setSelectedRole] = useState(user.role.name)
  const [isAssigning, setIsAssigning] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        if (canManageRoles && canReadRoles) {
          const res = await fetchRoles({ page: 1, limit: 100 })
          setRoles(res.data)
        }
        if (canReadPermissions) {
          setAllPermissions(await fetchAllPermissions())
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("general_error"))
      }
    }
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageRoles, canManagePermissions, canReadRoles, canReadPermissions])

  async function handleAssignRole() {
    setIsAssigning(true)
    try {
      const res = await assignUserRole(user.uniqueId, selectedRole)
      toast.success(res.message)
      revalidator.revalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setIsAssigning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to={ROUTES.USERS}>
            <ArrowLeftIcon className="size-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {user.firstName} {user.lastName}
          </h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("usersPage.details_title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {t("usersPage.role")}
              </p>
              <Badge variant="secondary" className="mt-1">
                {user.role.name}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {t("usersPage.status")}
              </p>
              <Badge
                variant={user.isActive ? "default" : "outline"}
                className="mt-1"
              >
                {user.isActive ? t("rbac.active") : t("rbac.inactive")}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {t("usersPage.verified")}
              </p>
              <Badge
                variant={user.emailVerifiedAt ? "default" : "outline"}
                className="mt-1"
              >
                {user.emailVerifiedAt
                  ? t("usersPage.verified")
                  : t("usersPage.unverified")}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {t("profile.locale")}
              </p>
              <p className="mt-1 text-sm font-medium uppercase">
                {user.preferredLocale}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {canLinkEmployee && (
        <EmployeeLinkCard
          user={user}
          onSaved={() => void revalidator.revalidate()}
        />
      )}

      {canManageRoles && (
        <Card>
          <CardHeader>
            <CardTitle>{t("rbac.assign_role")}</CardTitle>
            <CardDescription>{t("rbac.assign_role_text")}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <ComboboxSelect
              aria-label={t("rbac.assign_role")}
              className="w-56"
              options={(roles.length > 0
                ? roles.map((role) => role.name)
                : [user.role.name]
              ).map((roleName) => ({ value: roleName, label: roleName }))}
              value={selectedRole}
              onValueChange={setSelectedRole}
            />
            <Button
              onClick={handleAssignRole}
              disabled={isAssigning || selectedRole === user.role.name}
            >
              {isAssigning ? t("actions.updating") : t("rbac.assign_role")}
            </Button>
          </CardContent>
        </Card>
      )}

      <UserPermissionsCard
        key={`${user.uniqueId}:${user.updatedAt}:${user.permissions
          .map((p) => p.name)
          .join(",")}`}
        user={user}
        allPermissions={allPermissions}
        canEdit={canManagePermissions}
        onSaved={() => void revalidator.revalidate()}
      />
    </div>
  )
}

export default UserDetailsPage
