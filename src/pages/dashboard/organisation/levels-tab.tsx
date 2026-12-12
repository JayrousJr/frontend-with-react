import { useTranslation } from "react-i18next"
import { HistoryIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { deleteOrgUnitType, type OrgUnitType } from "@/services/organisation"
import type { OrganisationActions } from "./organisation"

export function LevelsTab({
  types,
  actions,
}: {
  types: OrgUnitType[]
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("organisation.tabs.levels")}</CardTitle>
        <CardDescription>{t("organisation.level.text")}</CardDescription>
        {actions.canManage && (
          <CardAction>
            <Button onClick={actions.addLevel}>
              <PlusIcon />
              {t("organisation.level.add")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">
                {t("organisation.fields.level_number")}
              </TableHead>
              <TableHead>{t("organisation.fields.name")}</TableHead>
              <TableHead className="text-right">
                {t("organisation.level.units")}
              </TableHead>
              <TableHead>{t("rbac.status")}</TableHead>
              <TableHead className="text-right">{t("rbac.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {types.map((type) => (
              <TableRow key={type.uniqueId}>
                <TableCell className="tabular-nums">{type.level}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2 font-medium">
                    {type.name}
                    {type.isLegalEntity && (
                      <Badge variant="secondary">
                        {t("organisation.fields.legal_entity")}
                      </Badge>
                    )}
                  </div>
                  {type.description && (
                    <div className="text-xs text-muted-foreground">
                      {type.description}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {type.unitCount}
                </TableCell>
                <TableCell>
                  <Badge variant={type.isActive ? "default" : "outline"}>
                    {type.isActive ? t("rbac.active") : t("rbac.inactive")}
                  </Badge>
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {actions.canAudit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("organisation.history.title")}
                      onClick={() =>
                        actions.showHistory(
                          "OrgUnitType",
                          type.uniqueId,
                          type.name
                        )
                      }
                    >
                      <HistoryIcon className="size-4" />
                    </Button>
                  )}
                  {actions.canManage && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("organisation.level.edit")}
                        onClick={() => actions.editLevel(type)}
                      >
                        <PencilIcon className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        aria-label={t("rbac.delete")}
                        disabled={type.unitCount > 0}
                        onClick={() =>
                          actions.confirmDelete(
                            t("organisation.level.delete_title", {
                              name: type.name,
                            }),
                            t("organisation.level.delete_text"),
                            () => deleteOrgUnitType(type.uniqueId)
                          )
                        }
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
