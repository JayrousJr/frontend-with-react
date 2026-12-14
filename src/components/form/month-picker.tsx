import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

/** `YYYY-MM` */
const PATTERN = /^(\d{4})-(\d{2})$/

function parse(value: string | null | undefined): [number, number] | null {
  const m = value ? PATTERN.exec(value) : null
  return m ? [Number(m[1]), Number(m[2])] : null
}

const key = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`

/**
 * Picks a month (`YYYY-MM`) from a year with twelve buttons, in place of the
 * browser's month input, which looks different in every browser and is
 * missing in some.
 */
export function MonthPicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  className,
  "aria-invalid": invalid,
}: {
  id?: string
  value: string | null | undefined
  onChange: (value: string) => void
  /** Earliest month that can be picked, `YYYY-MM` */
  min?: string
  max?: string
  disabled?: boolean
  className?: string
  "aria-invalid"?: boolean
}) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const selected = parse(value)
  const [year, setYear] = useState(
    () => selected?.[0] ?? new Date().getFullYear()
  )
  const monthName = (month: number, style: "long" | "short") =>
    new Intl.DateTimeFormat(i18n.language, {
      month: style,
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2000, month - 1, 1)))
  const label = selected
    ? new Intl.DateTimeFormat(i18n.language, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(selected[0], selected[1] - 1, 1)))
    : t("month_picker.placeholder")
  const outside = (month: string) =>
    Boolean((min && month < min) || (max && month > max))

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && selected) setYear(selected[0])
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={invalid}
          className={cn(
            "w-48 justify-start font-normal",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon />
          <span className="truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="mb-2 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={t("month_picker.previous_year")}
            onClick={() => setYear((y) => y - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="text-sm font-medium tabular-nums">{year}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={t("month_picker.next_year")}
            onClick={() => setYear((y) => y + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
            const k = key(year, month)
            const on = value === k
            return (
              <Button
                key={month}
                type="button"
                size="sm"
                variant={on ? "default" : "ghost"}
                disabled={outside(k)}
                aria-pressed={on}
                aria-label={monthName(month, "long")}
                onClick={() => {
                  onChange(k)
                  setOpen(false)
                }}
              >
                {monthName(month, "short")}
              </Button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
