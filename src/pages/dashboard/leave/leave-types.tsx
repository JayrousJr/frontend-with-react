import { useState } from "react"
import { useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  LEAVE_CATEGORIES,
  createLeaveType,
  type LeaveCategory,
  type LeaveType,
} from "@/services/leave"
import { useEntitlementText } from "./entitlement"
import { draftFrom, toInput } from "./policy"
import { PolicyFields } from "./policy-form"
import { UnconfirmedBadge } from "./shared"
import { days, leaveTypePath } from "./utils"

function NewTypeDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState("")
  const [category, setCategory] = useState<LeaveCategory>("OTHER")
  const [description, setDescription] = useState("")
  const [paysFare, setPaysFare] = useState(false)
  const [policy, setPolicy] = useState(() => draftFrom(undefined, true))
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("leave.types.new")}
      onClose={onClose}
      isSubmitting={busy}
      wide
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) {
          toast.error(t("leave.types.name_required"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await createLeaveType({
              name: name.trim(),
              category,
              description: description.trim() || null,
              paysFare,
              policy: toInput(policy, false),
            })
          )
          onClose()
          onSaved()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="type-name">{t("leave.types.name")}</FieldLabel>
          <Input
            id="type-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="type-category">
            {t("leave.types.category")}
          </FieldLabel>
          <ComboboxSelect
            id="type-category"
            className="w-full"
            options={LEAVE_CATEGORIES.map((c) => ({
              value: c,
              label: t(`leave.categories.${c}`),
            }))}
            value={category}
            onValueChange={(v) => setCategory(v as LeaveCategory)}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="type-description">
          {t("leave.types.description")}
        </FieldLabel>
        <Textarea
          id="type-description"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field orientation="horizontal">
        <Switch
          id="type-fare"
          checked={paysFare}
          onCheckedChange={setPaysFare}
        />
        <FieldContent>
          <FieldLabel htmlFor="type-fare">
            {t("leave.types.pays_fare")}
          </FieldLabel>
          <FieldDescription>{t("leave.types.pays_fare_help")}</FieldDescription>
        </FieldContent>
      </Field>
      <PolicyFields draft={policy} onChange={setPolicy} statutory={false} />
    </FormDialog>
  )
}

const LeaveTypesPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const types = useLoaderData() as LeaveType[]
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [adding, setAdding] = useState(false)
  const canConfigure = hasPermission(user, PERMISSIONS.LEAVE.CONFIGURE)
  const entitlement = useEntitlementText()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("leave.types.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("leave.types.subtitle")}
          </p>
        </div>
        {canConfigure && (
          <Button onClick={() => setAdding(true)}>
            <PlusIcon />
            {t("leave.types.new")}
          </Button>
        )}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("leave.types.name")}</TableHead>
              <TableHead>{t("leave.types.category")}</TableHead>
              <TableHead>{t("leave.types.entitlement")}</TableHead>
              <TableHead>{t("leave.policy.payPercent")}</TableHead>
              <TableHead>{t("leave.types.since")}</TableHead>
              <TableHead>{t("rbac.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {types.map((type) => {
              const current = type.policies[0]
              return (
                <TableRow
                  key={type.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(leaveTypePath(type.uniqueId))}
                >
                  <TableCell className="font-medium">
                    <span className="flex flex-wrap items-center gap-2">
                      {type.name}
                      {type.statutory && (
                        <Badge variant="secondary">
                          {t("leave.types.statutory")}
                        </Badge>
                      )}
                      {current && !current.legalConfirmed && type.statutory && (
                        <UnconfirmedBadge />
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {t(`leave.categories.${type.category}`)}
                  </TableCell>
                  <TableCell>{entitlement(current)}</TableCell>
                  <TableCell className="tabular-nums">
                    {current ? `${days(current.payPercent)}%` : "—"}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatCalendarDate(current?.effectiveFrom)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={type.isActive ? "secondary" : "outline"}>
                      {type.isActive
                        ? t("leave.types.active")
                        : t("leave.types.inactive")}
                    </Badge>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {adding && (
        <NewTypeDialog
          onClose={() => setAdding(false)}
          onSaved={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default LeaveTypesPage
