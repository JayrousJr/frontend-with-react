import { Fragment, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { groupPermissionsByDomain } from "@/lib/permissions"
import type { PermissionEntity } from "@/services/roles"
import { setUserPermissions, type User } from "@/services/users"

type View = "all" | "granted" | "missing"

/**
 * Every permission in the system, ticked when the user has it. Those that
 * come with the role are ticked and locked; the rest can be granted
 * directly. Filter to "Not granted" to see what the user can't do yet.
 */
export function UserPermissionsCard({
  user,
  allPermissions,
  canEdit,
  onSaved,
}: {
  user: User
  /** Every permission; when empty, only the user's own are listed */
  allPermissions: PermissionEntity[]
  canEdit: boolean
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const fromRole = new Set(user.role.permissions?.map((p) => p.name) ?? [])
  const saved = new Set(user.permissions.map((p) => p.name))
  const [direct, setDirect] = useState<Set<string>>(saved)
  const [view, setView] = useState<View>("all")
  const [busy, setBusy] = useState(false)

  const catalog: { name: string; description: string | null }[] =
    allPermissions.length > 0 ? allPermissions : user.allPermissions
  const has = (name: string) => fromRole.has(name) || direct.has(name)
  const granted = catalog.filter((p) => has(p.name)).length
  const changed =
    direct.size !== saved.size || [...direct].some((n) => !saved.has(n))
  const shown = catalog.filter((p) =>
    view === "all" ? true : view === "granted" ? has(p.name) : !has(p.name)
  )

  function toggle(name: string, on: boolean) {
    setDirect((prev) => {
      const next = new Set(prev)
      if (on) next.add(name)
      else next.delete(name)
      return next
    })
  }

  async function save() {
    setBusy(true)
    try {
      toast.success(
        (await setUserPermissions(user.uniqueId, [...direct])).message
      )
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
        <CardTitle>{t("usersPage.permissions.title")}</CardTitle>
        <CardDescription>
          {t("usersPage.permissions.text", {
            granted,
            total: catalog.length,
            role: user.role.name,
          })}
        </CardDescription>
        {canEdit && (
          <CardAction className="flex gap-2">
            {changed && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setDirect(saved)}
              >
                {t("usersPage.permissions.undo")}
              </Button>
            )}
            <Button disabled={busy || !changed} onClick={() => void save()}>
              {busy ? t("actions.saving") : t("actions.save")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList variant="line">
            <TabsTrigger value="all">
              {t("usersPage.permissions.all", { count: catalog.length })}
            </TabsTrigger>
            <TabsTrigger value="granted">
              {t("usersPage.permissions.granted", { count: granted })}
            </TabsTrigger>
            <TabsTrigger value="missing">
              {t("usersPage.permissions.missing", {
                count: catalog.length - granted,
              })}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {view === "missing"
              ? t("usersPage.permissions.none_missing")
              : t("rbac.no_permissions")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>{t("usersPage.permissions.permission")}</TableHead>
                <TableHead>{t("usersPage.permissions.allows")}</TableHead>
                <TableHead>{t("usersPage.permissions.source")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(groupPermissionsByDomain(shown)).map(
                ([domain, permissions]) => (
                  <Fragment key={domain}>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell
                        colSpan={4}
                        className="text-xs font-semibold text-muted-foreground uppercase"
                      >
                        {domain}
                      </TableCell>
                    </TableRow>
                    {permissions.map((p) => {
                      const role = fromRole.has(p.name)
                      const own = direct.has(p.name)
                      const id = `perm-${p.name}`
                      return (
                        <TableRow key={p.name}>
                          <TableCell>
                            <Checkbox
                              id={id}
                              checked={role || own}
                              disabled={!canEdit || role}
                              title={
                                role
                                  ? t("usersPage.permissions.locked")
                                  : undefined
                              }
                              onCheckedChange={(on) =>
                                toggle(p.name, on === true)
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <label htmlFor={id} className="cursor-pointer">
                              <code className="text-sm">{p.name}</code>
                            </label>
                          </TableCell>
                          <TableCell className="whitespace-normal text-muted-foreground">
                            {p.description ?? "—"}
                          </TableCell>
                          <TableCell>
                            {role ? (
                              <Badge variant="secondary">
                                {t("usersPage.permissions.from_role", {
                                  role: user.role.name,
                                })}
                              </Badge>
                            ) : own ? (
                              <Badge>{t("usersPage.permissions.direct")}</Badge>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {t("usersPage.permissions.not_granted")}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </Fragment>
                )
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
