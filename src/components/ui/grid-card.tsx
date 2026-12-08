import React from "react"
import { cn } from "@/lib/utils"

export function GridCard({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between rounded-md border bg-background px-5 py-4 transition-colors hover:bg-accent",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
