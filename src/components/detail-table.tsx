import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type DetailRow = {
  label: string
  value: React.ReactNode
  /** Leave the row out */
  hidden?: boolean
}

/**
 * Label and value pairs as a two-column table, for record details. Empty
 * values show a dash.
 */
export function DetailTable({
  rows,
  className,
}: {
  rows: DetailRow[]
  className?: string
}) {
  return (
    <Table className={cn("table-fixed", className)}>
      <TableBody>
        {rows
          .filter((row) => !row.hidden)
          .map((row) => (
            <TableRow key={row.label} className="hover:bg-transparent">
              <TableCell className="w-2/5 align-top whitespace-normal text-muted-foreground">
                {row.label}
              </TableCell>
              <TableCell className="align-top whitespace-normal">
                {row.value === null ||
                row.value === undefined ||
                row.value === ""
                  ? "—"
                  : row.value}
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  )
}
