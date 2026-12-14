import { useEffect, useState } from "react"
import {
  Link,
  useNavigate,
  useLoaderData,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import { EyeIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmployeePicker } from "@/components/employee-picker"
import { FormDialog } from "@/components/form/form-kit"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { DetailTable } from "@/components/detail-table"
import { fetchEmployee, type Employee } from "@/services/employees"
import { fetchRoles } from "@/services/roles"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DataTable } from "@/components/ui/data-table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { createUser, deleteUser, type User } from "@/services/users"

type LoaderData = {
  users: {
    data: User[]
    total: number
    page: number
    limit: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

/**
 * A new account for an employee. The names come from the employee's record
 * and the email from their work (or else personal) address; the server
 * makes a password and emails it to them. Permissions are ticked on the
 * user's page afterwards.
 */
function AddUserDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (uniqueId: string) => void
}) {
  const { t } = useTranslation()
  const [employee, setEmployee] = useState("")
  const [person, setPerson] = useState<Employee | null>(null)
  const [email, setEmail] = useState("")
  const [roleName, setRoleName] = useState("USER")
  const [roles, setRoles] = useState<{ value: string; label: string }[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    fetchRoles({ page: 1, limit: 100 }, { isActive: true })
      .then(
        (page) =>
          live &&
          setRoles(page.data.map((r) => ({ value: r.name, label: r.name })))
      )
      .catch(() => live && setRoles([{ value: "USER", label: "USER" }]))
    return () => {
      live = false
    }
  }, [])

  async function choose(uniqueId: string) {
    setEmployee(uniqueId)
    setPerson(null)
    if (!uniqueId) return
    try {
      const { employee: found } = await fetchEmployee(uniqueId)
      setPerson(found)
      setEmail(found.workEmail ?? found.personalEmail ?? "")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  return (
    <FormDialog
      title={t("usersPage.add.title")}
      description={t("usersPage.add.text")}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("usersPage.add.submit")}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!person || !email.trim()) {
          toast.error(t("usersPage.add.required"))
          return
        }
        setBusy(true)
        try {
          const created = await createUser({
            employeeUniqueId: employee,
            email: email.trim(),
            roleName: roleName || null,
          })
          toast.success(created.message)
          onClose()
          onCreated(created.uniqueId)
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="new-user-employee">
          {t("usersPage.add.employee")}
        </FieldLabel>
        <EmployeePicker
          id="new-user-employee"
          value={employee}
          onChange={(v) => void choose(v)}
        />
        <FieldDescription>{t("usersPage.add.employee_hint")}</FieldDescription>
      </Field>
      {person && (
        <>
          <DetailTable
            rows={[
              {
                label: t("usersPage.name"),
                value: [person.firstName, person.lastName].join(" "),
              },
              {
                label: t("usersPage.add.employee_number"),
                value: person.employeeNumber,
              },
            ]}
          />
          <Field>
            <FieldLabel htmlFor="new-user-email">
              {t("usersPage.email")}
            </FieldLabel>
            <Input
              id="new-user-email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldDescription>
              {person.workEmail || person.personalEmail
                ? t("usersPage.add.email_hint")
                : t("usersPage.add.email_missing")}
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-user-role">
              {t("usersPage.role")}
            </FieldLabel>
            <ComboboxSelect
              id="new-user-role"
              options={
                roles.length ? roles : [{ value: "USER", label: "USER" }]
              }
              value={roleName}
              onValueChange={setRoleName}
            />
            <FieldDescription>{t("usersPage.add.role_hint")}</FieldDescription>
          </Field>
          <p className="text-sm text-muted-foreground">
            {t("usersPage.add.password_note")}
          </p>
        </>
      )}
    </FormDialog>
  )
}

const UsersPage = () => {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const { users } = useLoaderData() as LoaderData
  const revalidator = useRevalidator()
  const navigation = useNavigation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [deletingUser, setDeletingUser] = useState<User | null>(null)
  const [adding, setAdding] = useState(false)
  const navigate = useNavigate()
  const canCreate = hasPermission(currentUser, PERMISSIONS.USERS.CREATE)

  const canDelete = hasPermission(currentUser, PERMISSIONS.USERS.DELETE)

  const updateParams = (patch: Record<string, string>) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })

  async function handleDelete() {
    if (!deletingUser) return
    try {
      const message = await deleteUser(deletingUser.uniqueId)
      toast.success(message)
      revalidator.revalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setDeletingUser(null)
    }
  }

  const columns: ColumnDef<User>[] = [
    {
      id: "name",
      header: t("usersPage.name"),
      cell: ({ row }) => (
        <span className="font-medium">
          {row.original.firstName} {row.original.lastName}
        </span>
      ),
    },
    {
      accessorKey: "email",
      header: t("usersPage.email"),
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.email}</span>
      ),
    },
    {
      id: "role",
      header: t("usersPage.role"),
      cell: ({ row }) => (
        <Badge variant="secondary">{row.original.role.name}</Badge>
      ),
    },
    {
      id: "status",
      header: t("usersPage.status"),
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "default" : "outline"}>
          {row.original.isActive ? t("rbac.active") : t("rbac.inactive")}
        </Badge>
      ),
    },
    {
      id: "verified",
      header: t("usersPage.verified"),
      cell: ({ row }) => (
        <Badge variant={row.original.emailVerifiedAt ? "default" : "outline"}>
          {row.original.emailVerifiedAt
            ? t("usersPage.verified")
            : t("usersPage.unverified")}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => (
        <div className="text-right">
          <Button variant="ghost" size="icon" asChild>
            <Link
              to={ROUTES.USER_DETAILS.replace(
                ":uniqueId",
                row.original.uniqueId
              )}
            >
              <EyeIcon className="size-4" />
            </Link>
          </Button>
          {canDelete && row.original.uniqueId !== currentUser?.uniqueId && (
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              onClick={() => setDeletingUser(row.original)}
            >
              <Trash2Icon className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("usersPage.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("usersPage.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("usersPage.title")}</CardTitle>
          {canCreate && (
            <CardAction>
              <Button onClick={() => setAdding(true)}>
                <PlusIcon />
                {t("usersPage.add.button")}
              </Button>
            </CardAction>
          )}
          <CardDescription>
            {t("usersPage.total", { count: users.total })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={users.data}
            total={users.total}
            page={users.page}
            pageSize={users.limit}
            isLoading={navigation.state === "loading"}
            onPageChange={(page) => updateParams({ page: String(page) })}
            onPageSizeChange={(size) => updateParams({ limit: String(size) })}
            searchPlaceholder={t("usersPage.search_placeholder")}
            searchValue={searchParams.get("q") ?? ""}
            onSearch={(value) => updateParams({ q: value, page: "" })}
            filters={[
              {
                key: "status",
                label: t("usersPage.status"),
                options: [
                  { label: t("rbac.active"), value: "active" },
                  { label: t("rbac.inactive"), value: "inactive" },
                ],
              },
              {
                key: "role",
                label: t("usersPage.role"),
                options: [
                  { label: "Admin", value: "ADMIN" },
                  { label: "Manager", value: "MANAGER" },
                  { label: "User", value: "USER" },
                ],
              },
            ]}
            activeFilters={{
              status: searchParams.get("status") ?? "",
              role: searchParams.get("role") ?? "",
            }}
            onFilterChange={(key, value) =>
              updateParams({ [key]: value, page: "" })
            }
            onClearFilters={() =>
              updateParams({ q: "", status: "", role: "", page: "" })
            }
          />
        </CardContent>
      </Card>

      {adding && (
        <AddUserDialog
          onClose={() => setAdding(false)}
          onCreated={(uniqueId) =>
            navigate(ROUTES.USER_DETAILS.replace(":uniqueId", uniqueId))
          }
        />
      )}

      <AlertDialog
        open={deletingUser !== null}
        onOpenChange={(open) => !open && setDeletingUser(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("usersPage.delete_user")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("usersPage.delete_user_confirm", {
                name: `${deletingUser?.firstName} ${deletingUser?.lastName}`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={handleDelete}
            >
              {t("rbac.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default UsersPage
