import i18n from "@/config/i18n"
import { cn } from "@/lib/utils"

interface LoadingProps {
  size?: "sm" | "md" | "lg"
  className?: string
  fullScreen?: boolean
}

export function Loading({
  size = "md",
  className,
  fullScreen = false,
}: LoadingProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  }

  const spinner = (
    <div
      className={cn(
        "animate-spin rounded-full border-2 border-border border-t-signal",
        sizeClasses[size],
        className
      )}
      role="status"
      aria-label={i18n.t("actions.loading")}
    >
      <span className="sr-only">{i18n.t("actions.loading")}</span>
    </div>
  )

  if (fullScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        {spinner}
      </div>
    )
  }

  return spinner
}
const LoadingPage = () => {
  return <Loading fullScreen size="lg" />
}

export default LoadingPage
