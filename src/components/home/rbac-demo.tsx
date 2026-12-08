import { useState } from "react"
import { useTranslation } from "react-i18next"
import { PencilIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type DemoRole = "admin" | "manager" | "user"

// Sample data only. In the real app permissions come from the backend and
// the UI checks membership; it never derives them from the role name.
const ROLE_PERMISSIONS: Record<DemoRole, string[]> = {
  admin: ["users.read", "users.update", "users.delete"],
  manager: ["users.read", "users.update"],
  user: ["users.read"],
}

const SAMPLE_USERS = [
  { name: "Amina Juma", role: "admin" },
  { name: "Daniel Okafor", role: "manager" },
  { name: "Grace Mwangi", role: "user" },
  { name: "Tom Lindqvist", role: "user" },
]

/**
 * Small working panel for the home page hero. Switching the role changes
 * which row actions render, the same way withPermission() hides UI in the
 * dashboard.
 */
export function RbacDemo() {
  const { t } = useTranslation()
  const [role, setRole] = useState<DemoRole>("manager")
  const permissions = ROLE_PERMISSIONS[role]
  const canEdit = permissions.includes("users.update")
  const canDelete = permissions.includes("users.delete")

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-[0_1px_0_0_var(--border),0_24px_48px_-24px_oklch(0.2_0.01_75/0.25)]">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-signal" aria-hidden />
          <span className="font-mono text-sm font-medium">
            {t("home.demo.title")}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="hidden sm:inline">{t("home.demo.viewing_as")}</span>
          <ComboboxSelect
            aria-label={t("home.demo.viewing_as")}
            size="sm"
            className="w-32"
            searchable={false}
            options={(["admin", "manager", "user"] as const).map((r) => ({
              value: r,
              label: t(`home.demo.roles.${r}`),
            }))}
            value={role}
            onValueChange={(v) => setRole(v as DemoRole)}
          />
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t("usersPage.name")}</TableHead>
            <TableHead>{t("usersPage.role")}</TableHead>
            <TableHead className="w-24 pr-4 text-right">
              <span className="sr-only">{t("rbac.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {SAMPLE_USERS.map((u) => (
            <TableRow key={u.name}>
              <TableCell className="pl-4 font-medium">{u.name}</TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {u.role}
              </TableCell>
              <TableCell className="pr-4">
                <div className="flex h-7 justify-end gap-1">
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("home.demo.edit")}
                    >
                      <PencilIcon />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      aria-label={t("home.demo.delete")}
                    >
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex flex-wrap items-center gap-1.5 border-t bg-muted/50 px-4 py-3">
        {permissions.map((p) => (
          <code
            key={p}
            className="rounded-sm border bg-background px-1.5 py-0.5 font-mono text-[11px]"
          >
            {p}
          </code>
        ))}
        {!canDelete && (
          <span className="text-xs text-muted-foreground">
            {t("home.demo.no_delete")}
          </span>
        )}
      </div>
    </div>
  )
}
