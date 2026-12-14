import { useState } from "react"
import { useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldLabel } from "@/components/ui/field"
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
import {
  APPROVER_KINDS,
  resetApprovalFlow,
  saveApprovalFlow,
  type ApprovalFlow,
  type ApproverKind,
  type FlowStepInput,
} from "@/services/approvals"
import type { FlowsData } from "./loader"

const MAX_STEPS = 10

type Draft = FlowStepInput & { key: number }

let nextKey = 1
const draft = (step: Partial<FlowStepInput> = {}): Draft => ({
  key: nextKey++,
  name: step.name ?? null,
  approverKind: step.approverKind ?? "LINE_MANAGER",
  roleUniqueId: step.roleUniqueId ?? null,
  userUniqueId: step.userUniqueId ?? null,
})

/** One step's fields, on a line: who decides, which role or user, a name. */
function StepRow({
  step,
  index,
  count,
  roles,
  users,
  onChange,
  onMove,
  onRemove,
}: {
  step: Draft
  index: number
  count: number
  roles: FlowsData["roles"]
  users: FlowsData["users"]
  onChange: (step: Draft) => void
  onMove: (by: number) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const id = `flow-step-${step.key}`
  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {t("approvals.flows.step_n", { n: index + 1 })}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("approvals.flows.move_up")}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUpIcon />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("approvals.flows.move_down")}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDownIcon />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("approvals.flows.remove_step")}
            disabled={count === 1}
            onClick={onRemove}
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-kind`}>
            {t("approvals.flows.decided_by")}
          </FieldLabel>
          <ComboboxSelect
            id={`${id}-kind`}
            searchable={false}
            options={APPROVER_KINDS.map((k) => ({
              value: k,
              label: t(`approvals.kind_labels.${k}`),
            }))}
            value={step.approverKind}
            onValueChange={(v) =>
              onChange({
                ...step,
                approverKind: v as ApproverKind,
                roleUniqueId: null,
                userUniqueId: null,
              })
            }
          />
        </Field>
        {step.approverKind === "ROLE" && (
          <Field>
            <FieldLabel htmlFor={`${id}-role`}>
              {t("approvals.flows.role")}
            </FieldLabel>
            <ComboboxSelect
              id={`${id}-role`}
              options={roles}
              value={step.roleUniqueId}
              placeholder={t("approvals.flows.choose_role")}
              onValueChange={(v) => onChange({ ...step, roleUniqueId: v })}
            />
          </Field>
        )}
        {step.approverKind === "USER" && (
          <Field>
            <FieldLabel htmlFor={`${id}-user`}>
              {t("approvals.flows.user")}
            </FieldLabel>
            <ComboboxSelect
              id={`${id}-user`}
              options={users}
              value={step.userUniqueId}
              placeholder={t("approvals.flows.choose_user")}
              onValueChange={(v) => onChange({ ...step, userUniqueId: v })}
            />
          </Field>
        )}
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={`${id}-name`}>
            {t("approvals.flows.step_name")}
          </FieldLabel>
          <Input
            id={`${id}-name`}
            maxLength={100}
            placeholder={t("approvals.flows.step_name_hint")}
            value={step.name ?? ""}
            onChange={(e) =>
              onChange({ ...step, name: e.target.value || null })
            }
          />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(`approvals.kind_help.${step.approverKind}`)}
      </p>
    </div>
  )
}

function FlowDialog({
  flow,
  roles,
  users,
  onClose,
  onSaved,
}: {
  flow: ApprovalFlow
  roles: FlowsData["roles"]
  users: FlowsData["users"]
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [steps, setSteps] = useState<Draft[]>(() =>
    flow.custom
      ? flow.steps.map((s) =>
          draft({
            name: s.name,
            approverKind: s.approverKind,
            roleUniqueId: s.role?.uniqueId ?? null,
            userUniqueId: s.user?.uniqueId ?? null,
          })
        )
      : [draft()]
  )
  const [description, setDescription] = useState(flow.description ?? "")
  const [busy, setBusy] = useState(false)

  function move(index: number, by: number) {
    setSteps((prev) => {
      const next = [...prev]
      const [item] = next.splice(index, 1)
      next.splice(index + by, 0, item)
      return next
    })
  }

  return (
    <FormDialog
      wide
      title={t("approvals.flows.edit_title", { process: flow.title })}
      description={t("approvals.flows.edit_text")}
      onClose={onClose}
      isSubmitting={busy}
      onSubmit={async (e) => {
        e.preventDefault()
        const missing = steps.some(
          (s) =>
            (s.approverKind === "ROLE" && !s.roleUniqueId) ||
            (s.approverKind === "USER" && !s.userUniqueId)
        )
        if (missing) {
          toast.error(t("approvals.flows.missing_target"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await saveApprovalFlow({
              process: flow.process,
              description: description.trim() || null,
              steps: steps.map((s) => ({
                name: s.name?.trim() || null,
                approverKind: s.approverKind,
                roleUniqueId: s.roleUniqueId,
                userUniqueId: s.userUniqueId,
              })),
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
      {steps.map((step, i) => (
        <StepRow
          key={step.key}
          step={step}
          index={i}
          count={steps.length}
          roles={roles}
          users={users}
          onChange={(next) =>
            setSteps((prev) => prev.map((s) => (s.key === step.key ? next : s)))
          }
          onMove={(by) => move(i, by)}
          onRemove={() =>
            setSteps((prev) => prev.filter((s) => s.key !== step.key))
          }
        />
      ))}
      {steps.length < MAX_STEPS && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() =>
            setSteps((prev) => [...prev, draft({ approverKind: "UNIT_HEAD" })])
          }
        >
          <PlusIcon />
          {t("approvals.flows.add_step")}
        </Button>
      )}
      <Field>
        <FieldLabel htmlFor="flow-description">
          {t("approvals.flows.description")}
        </FieldLabel>
        <Textarea
          id="flow-description"
          rows={2}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Each process's approval steps, with who decides each one. */
const ApprovalFlowsPage = () => {
  const { t } = useTranslation()
  const { flows, roles, users } = useLoaderData() as FlowsData
  const revalidator = useRevalidator()
  const [editing, setEditing] = useState<ApprovalFlow | null>(null)
  const [resetting, setResetting] = useState<ApprovalFlow | null>(null)
  const refresh = () => void revalidator.revalidate()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("approvals.flows.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("approvals.flows.subtitle")}
        </p>
      </div>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("approvals.flows.process")}</TableHead>
                <TableHead>{t("approvals.flows.steps")}</TableHead>
                <TableHead>{t("approvals.flows.source")}</TableHead>
                <TableHead className="text-right">
                  {t("approvals.flows.waiting_now")}
                </TableHead>
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flows.map((f) => (
                <TableRow key={f.process}>
                  <TableCell className="font-medium whitespace-normal">
                    {f.title}
                    {f.description && (
                      <div className="text-xs font-normal text-muted-foreground">
                        {f.description}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <ol className="space-y-0.5">
                      {f.steps.map((s) => (
                        <li key={s.position}>
                          <span className="text-muted-foreground tabular-nums">
                            {s.position}.
                          </span>{" "}
                          {s.label}
                          {s.name && s.name !== s.label && (
                            <span className="text-muted-foreground">
                              {" "}
                              ({s.name})
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </TableCell>
                  <TableCell>
                    <Badge variant={f.custom ? "default" : "outline"}>
                      {f.custom
                        ? t("approvals.flows.custom")
                        : t("approvals.flows.built_in")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {f.pendingCount}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2 whitespace-nowrap">
                      {f.custom && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setResetting(f)}
                        >
                          <RotateCcwIcon />
                          {t("approvals.flows.reset")}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditing(f)}
                      >
                        <PencilIcon />
                        {t("actions.edit")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-4 text-sm text-muted-foreground">
            {t("approvals.flows.footnote")}
          </p>
        </CardContent>
      </Card>
      {editing && (
        <FlowDialog
          flow={editing}
          roles={roles}
          users={users}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      {resetting && (
        <ConfirmDialog
          title={t("approvals.flows.reset_title", { process: resetting.title })}
          description={t("approvals.flows.reset_text")}
          confirmLabel={t("approvals.flows.reset")}
          onClose={() => setResetting(null)}
          onConfirm={async () => {
            const message = await resetApprovalFlow(resetting.process)
            refresh()
            return message
          }}
        />
      )}
    </div>
  )
}

export default ApprovalFlowsPage
