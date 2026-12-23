import { useEffect, useState } from "react"
import { useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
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
import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/context/auth-context"
import { formatCurrency } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  createLeaveFare,
  deleteLeaveFare,
  updateLeaveFare,
  type LeaveFare,
} from "@/services/leave"
import { fetchDistricts, type Place } from "@/services/locations"

const MONEY = /^\d+(\.\d{1,2})?$/

function FareDialog({
  fare,
  districts,
  onClose,
  onSaved,
}: {
  fare?: LeaveFare
  districts: Place[]
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [from, setFrom] = useState(fare?.fromDistrictUniqueId ?? "")
  const [to, setTo] = useState(fare?.toDistrictUniqueId ?? "")
  const [amount, setAmount] = useState(fare?.amount ?? "")
  const [source, setSource] = useState(fare?.source ?? "")
  const [busy, setBusy] = useState(false)
  const options = districts.map((d) => ({ value: d.uniqueId, label: d.name }))
  return (
    <FormDialog
      title={fare ? t("leave.fares.edit") : t("leave.fares.add")}
      onClose={onClose}
      isSubmitting={busy}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!from || !to) {
          toast.error(t("leave.fares.districts_required"))
          return
        }
        if (!MONEY.test(amount.trim())) {
          toast.error(t("leave.fares.amount_invalid"))
          return
        }
        setBusy(true)
        const input = {
          fromDistrictUniqueId: from,
          toDistrictUniqueId: to,
          amount: amount.trim(),
          source: source.trim() || null,
        }
        try {
          toast.success(
            fare
              ? await updateLeaveFare(fare.uniqueId, input)
              : await createLeaveFare(input)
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
          <FieldLabel htmlFor="fare-from">{t("leave.fares.from")}</FieldLabel>
          <ComboboxSelect
            id="fare-from"
            className="w-full"
            options={options}
            value={from}
            onValueChange={setFrom}
            placeholder={t("locations.district")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="fare-to">{t("leave.fares.to")}</FieldLabel>
          <ComboboxSelect
            id="fare-to"
            className="w-full"
            options={options}
            value={to}
            onValueChange={setTo}
            placeholder={t("locations.district")}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="fare-amount">{t("leave.fares.amount")}</FieldLabel>
        <Input
          id="fare-amount"
          inputMode="decimal"
          placeholder="35000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <FieldDescription>{t("leave.fares.amount_help")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="fare-source">{t("leave.fares.source")}</FieldLabel>
        <Input
          id="fare-source"
          maxLength={200}
          placeholder={t("leave.fares.source_placeholder")}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

const LeaveFaresPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const fares = useLoaderData() as LeaveFare[]
  const revalidator = useRevalidator()
  const canConfigure = hasPermission(user, PERMISSIONS.LEAVE.CONFIGURE)
  const [districts, setDistricts] = useState<Place[]>([])
  const [editing, setEditing] = useState<LeaveFare | "new" | null>(null)
  const [removing, setRemoving] = useState<LeaveFare | null>(null)

  useEffect(() => {
    if (!canConfigure) return
    fetchDistricts().then(setDistricts, () => setDistricts([]))
  }, [canConfigure])

  const refresh = () => void revalidator.revalidate()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("leave.fares.title")}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("leave.fares.subtitle")}
          </p>
        </div>
        {canConfigure && (
          <Button onClick={() => setEditing("new")}>
            <PlusIcon />
            {t("leave.fares.add")}
          </Button>
        )}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("leave.fares.from")}</TableHead>
              <TableHead>{t("leave.fares.to")}</TableHead>
              <TableHead className="text-right">
                {t("leave.fares.one_way")}
              </TableHead>
              <TableHead className="text-right">
                {t("leave.fares.return")}
              </TableHead>
              <TableHead>{t("leave.fares.source")}</TableHead>
              {canConfigure && (
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {fares.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={canConfigure ? 6 : 5}
                  className="py-8 text-center text-muted-foreground"
                >
                  {t("leave.fares.empty")}
                </TableCell>
              </TableRow>
            )}
            {fares.map((fare) => (
              <TableRow key={fare.uniqueId}>
                <TableCell className="font-medium">
                  {fare.fromDistrict}
                </TableCell>
                <TableCell className="font-medium">{fare.toDistrict}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(fare.amount)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(Number(fare.amount) * 2)}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {fare.source ?? "—"}
                </TableCell>
                {canConfigure && (
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("leave.fares.edit")}
                      onClick={() => setEditing(fare)}
                    >
                      <PencilIcon className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("leave.fares.remove")}
                      onClick={() => setRemoving(fare)}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing && (
        <FareDialog
          fare={editing === "new" ? undefined : editing}
          districts={districts}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("leave.fares.remove")}</AlertDialogTitle>
            <AlertDialogDescription>
              {removing &&
                t("leave.fares.remove_text", {
                  from: removing.fromDistrict,
                  to: removing.toDistrict,
                })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!removing) return
                try {
                  toast.success(await deleteLeaveFare(removing.uniqueId))
                  refresh()
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : t("general_error")
                  )
                } finally {
                  setRemoving(null)
                }
              }}
            >
              {t("leave.fares.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default LeaveFaresPage
