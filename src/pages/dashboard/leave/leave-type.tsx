import { useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowLeftIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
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
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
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
import { ROUTES } from "@/routes/routeConstants"
import {
  addLeavePolicy,
  deleteLeavePolicy,
  deleteLeaveType,
  updateLeavePolicy,
  updateLeaveType,
  type LeavePolicy,
  type LeaveType,
} from "@/services/leave"
import { useEntitlementText } from "./entitlement"
import { draftFrom, toInput } from "./policy"
import { PolicyFields } from "./policy-form"
import { UnconfirmedBadge } from "./shared"
import { days } from "./utils"

function TypeDialog({
  type,
  onClose,
  onDone,
}: {
  type: LeaveType
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(type.name)
  const [description, setDescription] = useState(type.description ?? "")
  const [active, setActive] = useState(type.isActive)
  const [paysFare, setPaysFare] = useState(type.paysFare)
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("leave.types.edit")}
      onClose={onClose}
      isSubmitting={busy}
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          toast.success(
            await updateLeaveType({
              uniqueId: type.uniqueId,
              name: name.trim(),
              description: description.trim() || null,
              isActive: active,
              paysFare,
            })
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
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
        <FieldLabel htmlFor="type-description">
          {t("leave.types.description")}
        </FieldLabel>
        <Textarea
          id="type-description"
          rows={3}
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
      {!type.statutory && (
        <Field orientation="horizontal">
          <Switch
            id="type-active"
            checked={active}
            onCheckedChange={setActive}
          />
          <FieldContent>
            <FieldLabel htmlFor="type-active">
              {t("leave.types.active")}
            </FieldLabel>
            <FieldDescription>{t("leave.types.active_hint")}</FieldDescription>
          </FieldContent>
        </Field>
      )}
    </FormDialog>
  )
}

function PolicyDialog({
  type,
  policy,
  onClose,
  onDone,
}: {
  type: LeaveType
  /** The version being changed; a new one starts from the latest */
  policy?: LeavePolicy
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(() =>
    draftFrom(policy ?? type.policies[0], !policy)
  )
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={policy ? t("leave.policy.edit") : t("leave.policy.new")}
      description={t("leave.policy.text")}
      onClose={onClose}
      isSubmitting={busy}
      wide
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          const input = toInput(draft, type.statutory)
          toast.success(
            policy
              ? await updateLeavePolicy(policy.uniqueId, input)
              : await addLeavePolicy(type.uniqueId, input)
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      <PolicyFields
        draft={draft}
        onChange={setDraft}
        statutory={type.statutory}
      />
    </FormDialog>
  )
}

type Open =
  | { kind: "type" }
  | { kind: "policy"; policy?: LeavePolicy }
  | { kind: "delete-policy"; policy: LeavePolicy }
  | { kind: "delete-type" }
  | null

const LeaveTypePage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const type = useLoaderData() as LeaveType
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [open, setOpen] = useState<Open>(null)
  const refresh = () => void revalidator.revalidate()
  const canConfigure = hasPermission(user, PERMISSIONS.LEAVE.CONFIGURE)
  const entitlement = useEntitlementText()
  const yes = t("leave.policy.yes")
  const no = t("leave.policy.no")

  const scope = (p: LeavePolicy) =>
    [
      p.jurisdiction
        ? t(`systemSettings.organisation.jurisdictions.${p.jurisdiction}`)
        : null,
      p.gender ? t(`employees.values.${p.gender}`) : null,
      p.employmentTypes.length
        ? p.employmentTypes.map((x) => t(`employees.values.${x}`)).join(", ")
        : null,
    ]
      .filter(Boolean)
      .join(" · ") || t("leave.policy.everyone")

  const pay = (p: LeavePolicy) =>
    p.reducedAfterDays && p.reducedPayPercent
      ? t("leave.policy.pay_reduced", {
          percent: days(p.payPercent),
          after: days(p.reducedAfterDays),
          reduced: days(p.reducedPayPercent),
        })
      : `${days(p.payPercent)}%`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="-ml-2" asChild>
            <Link to={ROUTES.LEAVE_TYPES}>
              <ArrowLeftIcon />
              {t("leave.types.title")}
            </Link>
          </Button>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
            {type.name}
            {type.statutory && (
              <Badge variant="secondary">{t("leave.types.statutory")}</Badge>
            )}
            {!type.isActive && (
              <Badge variant="outline">{t("leave.types.inactive")}</Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t(`leave.categories.${type.category}`)}
          </p>
          {type.description && (
            <p className="max-w-3xl text-sm">{type.description}</p>
          )}
        </div>
        {canConfigure && (
          <div className="flex flex-wrap gap-2">
            {!type.statutory && (
              <Button
                variant="outline"
                onClick={() => setOpen({ kind: "delete-type" })}
              >
                <Trash2Icon />
                {t("rbac.delete")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setOpen({ kind: "type" })}>
              <PencilIcon />
              {t("actions.edit")}
            </Button>
          </div>
        )}
      </div>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{t("leave.policy.title")}</CardTitle>
          <CardDescription>{t("leave.policy.subtitle")}</CardDescription>
          {canConfigure && (
            <CardAction>
              <Button size="sm" onClick={() => setOpen({ kind: "policy" })}>
                <PlusIcon />
                {t("leave.policy.new")}
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leave.policy.effectiveFrom")}</TableHead>
                <TableHead>{t("leave.policy.scope")}</TableHead>
                <TableHead>{t("leave.types.entitlement")}</TableHead>
                <TableHead>{t("leave.policy.accrual")}</TableHead>
                <TableHead>{t("leave.policy.dayBasis")}</TableHead>
                <TableHead>{t("leave.policy.payPercent")}</TableHead>
                <TableHead>{t("leave.policy.carryForwardDays")}</TableHead>
                <TableHead>{t("leave.policy.documentAfterDays")}</TableHead>
                <TableHead>{t("leave.policy.encashable")}</TableHead>
                {canConfigure && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {type.policies.map((p) => (
                <TableRow key={p.uniqueId}>
                  <TableCell className="tabular-nums">
                    {formatCalendarDate(p.effectiveFrom)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {scope(p)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap items-center gap-2">
                      {entitlement(p)}
                      {type.statutory && !p.legalConfirmed && (
                        <UnconfirmedBadge />
                      )}
                    </div>
                    {p.statutoryDays && (
                      <div className="text-xs text-muted-foreground">
                        {t("leave.policy.legal_minimum", {
                          days: days(p.statutoryDays),
                        })}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {p.cycle === "PER_REQUEST"
                      ? "—"
                      : t(`leave.accruals.${p.accrual}`)}
                  </TableCell>
                  <TableCell>{t(`leave.bases.${p.dayBasis}`)}</TableCell>
                  <TableCell className="whitespace-normal">{pay(p)}</TableCell>
                  <TableCell className="tabular-nums">
                    {p.carryForwardDays === null
                      ? t("leave.policy.all")
                      : days(p.carryForwardDays)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {p.documentAfterDays === null
                      ? t("leave.policy.never")
                      : Number(p.documentAfterDays) === 0
                        ? t("leave.policy.always")
                        : t("leave.policy.after", {
                            days: days(p.documentAfterDays),
                          })}
                  </TableCell>
                  <TableCell>{p.encashable ? yes : no}</TableCell>
                  {canConfigure && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("actions.edit")}
                          onClick={() => setOpen({ kind: "policy", policy: p })}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("rbac.delete")}
                          disabled={type.policies.length < 2}
                          onClick={() =>
                            setOpen({ kind: "delete-policy", policy: p })
                          }
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {type.policies.some((p) => p.note) && (
            <div className="mt-4 space-y-1 text-sm text-muted-foreground">
              {type.policies
                .filter((p) => p.note)
                .map((p) => (
                  <p key={p.uniqueId}>
                    <span className="tabular-nums">
                      {formatCalendarDate(p.effectiveFrom)}
                    </span>
                    : {p.note}
                  </p>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {open?.kind === "type" && (
        <TypeDialog
          type={type}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "policy" && (
        <PolicyDialog
          type={type}
          policy={open.policy}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "delete-policy" && (
        <ConfirmDialog
          title={t("leave.policy.delete")}
          description={t("leave.policy.delete_text", {
            date: formatCalendarDate(open.policy.effectiveFrom),
          })}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await deleteLeavePolicy(open.policy.uniqueId)
            refresh()
            return message
          }}
        />
      )}
      {open?.kind === "delete-type" && (
        <ConfirmDialog
          title={t("leave.types.delete")}
          description={t("leave.types.delete_text", { name: type.name })}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await deleteLeaveType(type.uniqueId)
            navigate(ROUTES.LEAVE_TYPES)
            return message
          }}
        />
      )}
    </div>
  )
}

export default LeaveTypePage
