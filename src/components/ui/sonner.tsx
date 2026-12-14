import { useTheme } from "@/components/theme-provider"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react"

/**
 * Toasts take the colour of their type (green success, red error, amber
 * warning, blue info) and every one has a close button, so a long message
 * can be dismissed without waiting for it to time out.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  // The app's own theme, so toasts match the page and not only the OS.
  const { theme } = useTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      richColors
      closeButton
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast pr-9!",
          closeButton:
            "left-auto! right-2! top-1/2! -translate-y-1/2! transform-none! size-6! border-0! bg-transparent! text-current! opacity-60 hover:opacity-100 hover:bg-black/5! dark:hover:bg-white/10!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
