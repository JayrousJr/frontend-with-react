import type { ReactNode } from "react"

interface StatusPageProps {
  code: string
  title: string
  message: string
  action: ReactNode
}

/** Shared layout for 403, 404, crash and stale-deploy screens. */
export function StatusPage({ code, title, message, action }: StatusPageProps) {
  return (
    <main className="flex min-h-svh items-center justify-center px-4">
      <div className="flex max-w-md flex-col items-start gap-4">
        <p className="font-mono text-sm text-signal">{code}</p>
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">{message}</p>
        <div className="mt-2">{action}</div>
      </div>
    </main>
  )
}
