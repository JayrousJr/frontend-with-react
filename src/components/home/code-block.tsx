import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CheckIcon, CopyIcon } from "lucide-react"

import { cn } from "@/lib/utils"

interface CodeBlockProps {
  code: string
  /** Shown in the header bar, e.g. a file name or "terminal". */
  label: string
  className?: string
}

export function CodeBlock({ code, label, className }: CodeBlockProps) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(id)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); the text
      // is still selectable, so failing quietly is fine here.
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-[oklch(0.19_0.01_75)] text-[oklch(0.93_0.008_85)] dark:bg-[oklch(0.13_0.006_70)]",
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-xs text-white/55">{label}</span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 font-mono text-xs text-white/55 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-signal focus-visible:outline-none"
        >
          {copied ? (
            <CheckIcon className="size-3.5 text-signal" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          {copied ? t("home.code.copied") : t("home.code.copy")}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  )
}
