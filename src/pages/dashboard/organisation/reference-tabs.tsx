import { useMemo } from "react"
import { useNavigation, useSearchParams } from "react-router"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Controller,
  useForm,
  type Control,
  type FieldValues,
} from "react-hook-form"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { HistoryIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import {
  FormDialog,
  SwitchField,
  TextareaField,
} from "@/components/form/form-kit"
import { TextField } from "@/components/form/text-field"
import { WardPicker } from "@/components/ward-picker"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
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
import { DataTable } from "@/components/ui/data-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { showSaveError } from "@/lib/form-errors"
import type { Paginated } from "@/services/organisation"
import {
  createCadre,
  createDocumentType,
  createWorkLocation,
  deleteCadre,
  deleteDocumentType,
  deleteWorkLocation,
  updateCadre,
  updateDocumentType,
  updateWorkLocation,
  type Cadre,
  type DocumentType,
  type WorkLocation,
} from "@/services/records"
import type { Ward } from "@/services/locations"
import type { OrganisationActions } from "./organisation"

/** One input of a reference-list form. */
type FieldSpec = {
  name: string
  label: string
  kind: "text" | "textarea" | "number" | "switch" | "ward"
  /** For ward: the ward already chosen */
  ward?: Ward | null
  /** For text and textarea */
  max?: number
  /** For number: the allowed range; empty is allowed */
  range?: [number, number]
  /** For switch */
  description?: string
  /** Shown only when editing (the active switch) */
  editOnly?: boolean
}

type FormValues = Record<string, string | boolean>

/**
 * Add or edit form for the simple reference lists: a code and a name plus
 * a few text, number or yes/no fields. `save` gets the cleaned values: empty
 * text becomes null and numbers are numbers.
 */
export function ReferenceDialog({
  title,
  fields,
  initial,
  isEdit,
  save,
  onClose,
  onSaved,
}: {
  title: string
  fields: FieldSpec[]
  initial: FormValues
  isEdit: boolean
  save: (values: Record<string, unknown>) => Promise<string>
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => {
    const shape: Record<string, z.ZodType> = {
      // Shown only; the server generates codes.
      code: z.string(),
      name: z
        .string()
        .trim()
        .min(1, t("validation.required"))
        .max(200, t("systemSettings.errors.too_long", { max: 200 })),
    }
    for (const field of fields) {
      if (field.kind === "switch") shape[field.name] = z.boolean()
      else if (field.kind === "number") {
        const [min, max] = field.range ?? [0, 1000]
        shape[field.name] = z
          .string()
          .trim()
          .refine(
            (v) =>
              v === "" ||
              (Number.isInteger(Number(v)) &&
                Number(v) >= min &&
                Number(v) <= max),
            t("systemSettings.errors.between", { min, max })
          )
      } else {
        const max = field.max ?? 500
        shape[field.name] = z
          .string()
          .max(max, t("systemSettings.errors.too_long", { max }))
      }
    }
    return z.object(shape)
  }, [fields, t])

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: initial,
  })

  async function submit(values: FormValues) {
    const cleaned: Record<string, unknown> = {
      name: String(values.name).trim(),
    }
    for (const field of fields) {
      if (field.editOnly && !isEdit) continue
      const value = values[field.name]
      if (field.kind === "switch") cleaned[field.name] = Boolean(value)
      else if (field.kind === "number")
        cleaned[field.name] = String(value).trim()
          ? Number(String(value).trim())
          : null
      else cleaned[field.name] = String(value).trim() || null
    }
    try {
      toast.success(await save(cleaned))
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, ["code", "name", ...fields.map((f) => f.name)])
    }
  }

  const control = form.control as unknown as Control<FieldValues>
  return (
    <FormDialog
      title={title}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <div className="grid gap-4">
        <TextField
          control={control}
          name="name"
          label={t("organisation.fields.name")}
        />
      </div>
      {fields.map((field) => {
        if (field.editOnly && !isEdit) return null
        if (field.kind === "switch")
          return (
            <SwitchField
              key={field.name}
              control={control}
              name={field.name}
              label={field.label}
              description={field.description}
            />
          )
        if (field.kind === "ward")
          return (
            <Controller
              key={field.name}
              control={control}
              name={field.name}
              render={({ field: f }) => (
                <Field>
                  <FieldLabel>{field.label}</FieldLabel>
                  <WardPicker
                    value={f.value as string}
                    initial={field.ward}
                    onChange={(w) => f.onChange(w ?? "")}
                  />
                  {field.description && (
                    <FieldDescription>{field.description}</FieldDescription>
                  )}
                </Field>
              )}
            />
          )
        if (field.kind === "textarea")
          return (
            <TextareaField
              key={field.name}
              control={control}
              name={field.name}
              label={field.label}
            />
          )
        return (
          <TextField
            key={field.name}
            control={control}
            name={field.name}
            label={field.label}
            type={field.kind === "number" ? "number" : "text"}
            min={field.range?.[0]}
            max={field.range?.[1]}
          />
        )
      })}
    </FormDialog>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation()
  return (
    <Badge variant={active ? "default" : "outline"}>
      {active ? t("rbac.active") : t("rbac.inactive")}
    </Badge>
  )
}

export function RowActions({
  canManage,
  onHistory,
  onEdit,
  onDelete,
  editLabel,
}: {
  canManage: boolean
  onHistory?: () => void
  onEdit: () => void
  onDelete: () => void
  editLabel: string
}) {
  const { t } = useTranslation()
  return (
    <div className="text-right whitespace-nowrap">
      {onHistory && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("organisation.history.title")}
          onClick={onHistory}
        >
          <HistoryIcon className="size-4" />
        </Button>
      )}
      {canManage && (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label={editLabel}
            onClick={onEdit}
          >
            <PencilIcon className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={t("rbac.delete")}
            onClick={onDelete}
          >
            <Trash2Icon className="size-4" />
          </Button>
        </>
      )}
    </div>
  )
}

/** A paginated reference list with search and an active filter. */
export function PagedListCard<T>({
  title,
  description,
  addLabel,
  searchLabel,
  page,
  columns,
  actions,
  onAdd,
  onRowClick,
}: {
  title: string
  description: string
  addLabel: string
  searchLabel: string
  page: Paginated<T>
  columns: ColumnDef<T>[]
  actions: OrganisationActions
  onAdd: () => void
  onRowClick?: (row: T) => void
}) {
  const { t } = useTranslation()
  const navigation = useNavigation()
  const [params] = useSearchParams()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {actions.canManage && (
          <CardAction>
            <Button onClick={onAdd}>
              <PlusIcon />
              {addLabel}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={page.data}
          total={page.total}
          page={page.page}
          pageSize={page.limit}
          isLoading={navigation.state === "loading"}
          onPageChange={(p) => actions.setParams({ page: String(p) })}
          onPageSizeChange={(size) =>
            actions.setParams({ limit: String(size) })
          }
          searchPlaceholder={searchLabel}
          searchValue={params.get("q") ?? ""}
          onSearch={(value) => actions.setParams({ q: value, page: "" })}
          filters={[
            {
              key: "active",
              label: t("rbac.status"),
              options: [
                { label: t("rbac.active"), value: "yes" },
                { label: t("rbac.inactive"), value: "no" },
              ],
            },
          ]}
          activeFilters={{ active: params.get("active") ?? "" }}
          onFilterChange={(key, value) =>
            actions.setParams({ [key]: value, page: "" })
          }
          onClearFilters={() =>
            actions.setParams({ q: "", active: "", page: "" })
          }
          onRowClick={onRowClick}
        />
      </CardContent>
    </Card>
  )
}

function nameCell(name: string, detail: string | null) {
  return (
    <div>
      <div>{name}</div>
      {detail && (
        <div className="max-w-md truncate text-xs text-muted-foreground">
          {detail}
        </div>
      )}
    </div>
  )
}

function usageColumn<T extends { usageCount: number }>(
  header: string
): ColumnDef<T> {
  return {
    id: "usage",
    header: () => <div className="text-right">{header}</div>,
    cell: ({ row }) => (
      <div className="text-right tabular-nums">{row.original.usageCount}</div>
    ),
  }
}

// Work locations

function useWorkLocationForm() {
  const { t } = useTranslation()
  return (location?: WorkLocation) => ({
    title: location
      ? t("organisation.work_location.edit")
      : t("organisation.work_location.add"),
    fields: [
      {
        name: "region",
        label: t("organisation.fields.region"),
        kind: "text",
        max: 100,
      },
      {
        name: "address",
        label: t("organisation.fields.address"),
        kind: "textarea",
        max: 500,
      },
      {
        name: "wardUniqueId",
        label: t("locations.ward"),
        kind: "ward",
        ward: location?.ward,
        description: t("organisation.work_location.ward_help"),
      },
      {
        name: "isActive",
        label: t("organisation.fields.active"),
        kind: "switch",
        description: t("organisation.work_location.active_text"),
        editOnly: true,
      },
    ] satisfies FieldSpec[],
    initial: {
      code: location?.code ?? "",
      name: location?.name ?? "",
      region: location?.region ?? "",
      address: location?.address ?? "",
      wardUniqueId: location?.ward?.uniqueId ?? "",
      isActive: location?.isActive ?? true,
    },
    isEdit: Boolean(location),
    save: (values: Record<string, unknown>) =>
      location
        ? updateWorkLocation({ ...values, uniqueId: location.uniqueId })
        : createWorkLocation(
            values as Parameters<typeof createWorkLocation>[0]
          ),
  })
}

export function WorkLocationsTab({
  page,
  actions,
}: {
  page: Paginated<WorkLocation>
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const formFor = useWorkLocationForm()
  const columns: ColumnDef<WorkLocation>[] = [
    {
      id: "name",
      header: t("organisation.fields.name"),
      cell: ({ row }) => nameCell(row.original.name, row.original.address),
    },
    {
      id: "region",
      header: t("organisation.fields.region"),
      cell: ({ row }) =>
        row.original.ward
          ? `${row.original.ward.district}, ${row.original.ward.region}`
          : (row.original.region ?? "—"),
    },
    usageColumn(t("organisation.work_location.used_by")),
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => {
        const loc = row.original
        return (
          <RowActions
            canManage={actions.canManage}
            editLabel={t("organisation.work_location.edit")}
            onHistory={
              actions.canAudit
                ? () =>
                    actions.showHistory("WorkLocation", loc.uniqueId, loc.name)
                : undefined
            }
            onEdit={() => actions.openReference(formFor(loc))}
            onDelete={() =>
              actions.confirmDelete(
                t("organisation.work_location.delete_title", {
                  name: loc.name,
                }),
                t("organisation.work_location.delete_text"),
                () => deleteWorkLocation(loc.uniqueId)
              )
            }
          />
        )
      },
    },
  ]
  return (
    <PagedListCard
      title={t("organisation.tabs.work_locations")}
      description={t("organisation.work_location.text")}
      addLabel={t("organisation.work_location.add")}
      searchLabel={t("organisation.work_location.search")}
      page={page}
      columns={columns}
      actions={actions}
      onAdd={() => actions.openReference(formFor())}
    />
  )
}

// Cadres

function useCadreForm() {
  const { t } = useTranslation()
  return (cadre?: Cadre) => ({
    title: cadre ? t("organisation.cadre.edit") : t("organisation.cadre.add"),
    fields: [
      {
        name: "promotionAfterYears",
        label: t("organisation.fields.promotion_after_years"),
        kind: "number",
        range: [1, 20],
      },
      {
        name: "schemeOfService",
        label: t("organisation.fields.scheme_of_service"),
        kind: "textarea",
        max: 4000,
      },
      {
        name: "entryRequirements",
        label: t("organisation.fields.entry_requirements"),
        kind: "textarea",
        max: 4000,
      },
      {
        name: "isActive",
        label: t("organisation.fields.active"),
        kind: "switch",
        description: t("organisation.cadre.active_text"),
        editOnly: true,
      },
    ] satisfies FieldSpec[],
    initial: {
      code: cadre?.code ?? "",
      name: cadre?.name ?? "",
      promotionAfterYears: cadre?.promotionAfterYears?.toString() ?? "",
      schemeOfService: cadre?.schemeOfService ?? "",
      entryRequirements: cadre?.entryRequirements ?? "",
      isActive: cadre?.isActive ?? true,
    },
    isEdit: Boolean(cadre),
    save: (values: Record<string, unknown>) =>
      cadre
        ? updateCadre({ ...values, uniqueId: cadre.uniqueId })
        : createCadre(values as Parameters<typeof createCadre>[0]),
  })
}

export function CadresTab({
  page,
  actions,
}: {
  page: Paginated<Cadre>
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const formFor = useCadreForm()
  const columns: ColumnDef<Cadre>[] = [
    {
      id: "name",
      header: t("organisation.fields.name"),
      cell: ({ row }) =>
        nameCell(row.original.name, row.original.schemeOfService),
    },
    {
      id: "promotion",
      header: () => (
        <div className="text-right">
          {t("organisation.fields.promotion_after_years")}
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {row.original.promotionAfterYears ?? "—"}
        </div>
      ),
    },
    usageColumn(t("organisation.cadre.used_by")),
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => {
        const cadre = row.original
        return (
          <RowActions
            canManage={actions.canManage}
            editLabel={t("organisation.cadre.edit")}
            onHistory={
              actions.canAudit
                ? () => actions.showHistory("Cadre", cadre.uniqueId, cadre.name)
                : undefined
            }
            onEdit={() => actions.openReference(formFor(cadre))}
            onDelete={() =>
              actions.confirmDelete(
                t("organisation.cadre.delete_title", { name: cadre.name }),
                t("organisation.cadre.delete_text"),
                () => deleteCadre(cadre.uniqueId)
              )
            }
          />
        )
      },
    },
  ]
  return (
    <PagedListCard
      title={t("organisation.tabs.cadres")}
      description={t("organisation.cadre.text")}
      addLabel={t("organisation.cadre.add")}
      searchLabel={t("organisation.cadre.search")}
      page={page}
      columns={columns}
      actions={actions}
      onAdd={() => actions.openReference(formFor())}
    />
  )
}

// Document types

function useDocumentTypeForm() {
  const { t } = useTranslation()
  return (type?: DocumentType) => ({
    title: type
      ? t("organisation.document_type.edit")
      : t("organisation.document_type.add"),
    fields: [
      {
        name: "description",
        label: t("organisation.fields.description"),
        kind: "textarea",
        max: 2000,
      },
      {
        name: "isConfidential",
        label: t("organisation.fields.confidential"),
        kind: "switch",
        description: t("organisation.document_type.confidential_text"),
      },
      {
        name: "hasExpiry",
        label: t("organisation.fields.has_expiry"),
        kind: "switch",
        description: t("organisation.document_type.expiry_text"),
      },
      {
        name: "isActive",
        label: t("organisation.fields.active"),
        kind: "switch",
        description: t("organisation.document_type.active_text"),
        editOnly: true,
      },
    ] satisfies FieldSpec[],
    initial: {
      code: type?.code ?? "",
      name: type?.name ?? "",
      description: type?.description ?? "",
      isConfidential: type?.isConfidential ?? false,
      hasExpiry: type?.hasExpiry ?? false,
      isActive: type?.isActive ?? true,
    },
    isEdit: Boolean(type),
    save: (values: Record<string, unknown>) =>
      type
        ? updateDocumentType({ ...values, uniqueId: type.uniqueId })
        : createDocumentType(
            values as Parameters<typeof createDocumentType>[0]
          ),
  })
}

export function DocumentTypesTab({
  types,
  canManage,
  actions,
}: {
  types: DocumentType[]
  /** Document types are kept by employees.manage, not organisation.manage */
  canManage: boolean
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const formFor = useDocumentTypeForm()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("organisation.tabs.document_types")}</CardTitle>
        <CardDescription>
          {t("organisation.document_type.text")}
        </CardDescription>
        {canManage && (
          <CardAction>
            <Button onClick={() => actions.openReference(formFor())}>
              <PlusIcon />
              {t("organisation.document_type.add")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("organisation.fields.name")}</TableHead>
                <TableHead>{t("organisation.document_type.rules")}</TableHead>
                <TableHead className="text-right">
                  {t("organisation.document_type.used_by")}
                </TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {types.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-20 text-center text-muted-foreground"
                  >
                    {t("dataTable.no_results")}
                  </TableCell>
                </TableRow>
              )}
              {types.map((type) => (
                <TableRow key={type.uniqueId}>
                  <TableCell>{nameCell(type.name, type.description)}</TableCell>
                  <TableCell className="space-x-1">
                    {type.isConfidential && (
                      <Badge variant="secondary">
                        {t("organisation.fields.confidential")}
                      </Badge>
                    )}
                    {type.hasExpiry && (
                      <Badge variant="outline">
                        {t("organisation.fields.has_expiry")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {type.usageCount}
                  </TableCell>
                  <TableCell>
                    <ActiveBadge active={type.isActive} />
                  </TableCell>
                  <TableCell>
                    <RowActions
                      canManage={canManage}
                      editLabel={t("organisation.document_type.edit")}
                      onHistory={
                        actions.canAudit
                          ? () =>
                              actions.showHistory(
                                "DocumentType",
                                type.uniqueId,
                                type.name
                              )
                          : undefined
                      }
                      onEdit={() => actions.openReference(formFor(type))}
                      onDelete={() =>
                        actions.confirmDelete(
                          t("organisation.document_type.delete_title", {
                            name: type.name,
                          }),
                          t("organisation.document_type.delete_text"),
                          () => deleteDocumentType(type.uniqueId)
                        )
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
