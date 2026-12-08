import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-context"
import { APP_NAME, REPO_URL, footerSocialLinks, logo } from "@/lib/exports"
import { ROUTES } from "@/routes/routeConstants"
import { subscribeToNewsletter } from "@/services/account"

const Footer = () => {
  const { isAuthenticated } = useAuth()
  const { t } = useTranslation()

  const groups = [
    {
      title: t("footer.groups.product"),
      links: [
        { label: t("nav.blog"), to: ROUTES.BLOG },
        { label: t("auth.signup"), to: ROUTES.REGISTER },
        { label: t("auth.login"), to: ROUTES.LOGIN },
      ],
    },
    {
      title: t("footer.groups.source"),
      links: [
        { label: t("footer.links.repository"), to: REPO_URL },
        { label: t("footer.links.issues"), to: `${REPO_URL}/issues` },
        {
          label: t("footer.links.license"),
          to: `${REPO_URL}/blob/main/LICENSE`,
        },
      ],
    },
  ]

  async function subscribe() {
    try {
      const res = await subscribeToNewsletter()
      toast.success(res.subscribeToNewsletter?.message)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("general_error"))
    }
  }

  return (
    <footer className="mt-24 border-t">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col items-start gap-4">
          <Link to={ROUTES.HOME} className="flex items-center gap-2">
            <img src={logo} alt="" className="size-7" />
            <span className="font-mono text-sm font-semibold">{APP_NAME}</span>
          </Link>
          <p className="max-w-sm text-sm text-muted-foreground">
            {t("footer.about")}
          </p>
          <div className="flex gap-1">
            {footerSocialLinks.map((s) => (
              <Button key={s.name} variant="ghost" size="icon-sm" asChild>
                <a href={s.url} target="_blank" rel="noreferrer">
                  <s.icon />
                  <span className="sr-only">{s.name}</span>
                </a>
              </Button>
            ))}
          </div>
          {isAuthenticated && (
            <Button variant="outline" size="sm" onClick={subscribe}>
              {t("footer.newsletter_subscription")}
            </Button>
          )}
        </div>

        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="mb-4 font-mono text-xs tracking-wide text-muted-foreground uppercase">
              {group.title}
            </h3>
            <ul className="space-y-2.5 text-sm">
              {group.links.map((link) => (
                <li key={link.to}>
                  {link.to.startsWith("http") ? (
                    <a
                      href={link.to}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-signal"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.to} className="hover:text-signal">
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-muted-foreground">
          ©{" "}
          {t("footer.copyright", {
            year: new Date().getFullYear(),
            company: APP_NAME,
          })}
        </p>
      </div>
    </footer>
  )
}

export default Footer
