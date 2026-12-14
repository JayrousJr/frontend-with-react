import { useSettings } from "@/context/settings-context"
import { useAuthenticatedImage } from "@/hooks/use-authenticated-image"

/**
 * The top of a printed document: the logo from settings, if any, over the
 * employer's name and address.
 */
export function DocumentHeader({
  name,
  address,
}: {
  name: string
  address?: string | null
}) {
  const { settings } = useSettings()
  const logo = useAuthenticatedImage(
    settings.logoUri ? `/files/download/${settings.logoUri}` : null
  )
  return (
    <header className="space-y-2 border-b pb-6 text-center">
      {logo && (
        <img
          src={logo}
          alt=""
          className="mx-auto mb-2 max-h-24 max-w-48 object-contain"
        />
      )}
      <div className="text-xl font-semibold tracking-wide uppercase">
        {name}
      </div>
      {address && (
        <div className="text-sm whitespace-pre-line text-muted-foreground">
          {address}
        </div>
      )}
    </header>
  )
}
