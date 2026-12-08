import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CodeBlock } from "@/components/home/code-block"
import { RbacDemo } from "@/components/home/rbac-demo"
import { useAuth } from "@/context/auth-context"
import { REPO_URL } from "@/lib/exports"
import { ROUTES } from "@/routes/routeConstants"

// Code shown on the page mirrors the template's real APIs (routes.tsx,
// src/hocs, .env.example, src/services). Update these if those change.
const FEATURES = [
  {
    id: "route_guards",
    label: "src/routes/routes.tsx",
    code: `{
  element: (
    <PermissionRoute
      requiredPermissions={[PERMISSIONS.USERS.READ]}
    />
  ),
  children: [{ path: ROUTES.USERS, lazy: ... }],
}`,
  },
  {
    id: "hocs",
    label: "src/hocs/with-permission.tsx",
    code: `const DeleteButton =
  withPermission(["users.delete"])(Button)

// Renders nothing for users without users.delete
<DeleteButton onClick={remove}>Delete</DeleteButton>`,
  },
  {
    id: "auth",
    label: ".env",
    code: `VITE_API_URL="http://localhost:3000/api"
VITE_GRAPHQL_URL="http://localhost:3000/api/graphql"
VITE_AUTH_STRATEGY="jwt"   # jwt | session`,
  },
  {
    id: "data",
    label: "src/services/users.ts",
    code: `export async function fetchUser(uniqueId: string): Promise<User> {
  const data = await gql<
    { getUsers: PaginatedResponse<User> },
    { filter: UserFilterInput }
  >(GET_USERS, { filter: { uniqueId } })
  return data.getUsers.data[0]
}`,
  },
] as const

const EXTRAS = [
  "data_tables",
  "selects",
  "uploads",
  "newsletter",
  "analytics",
  "blog",
  "themes",
  "languages",
] as const

const SETUP = `git clone ${REPO_URL}.git
cd frontend-with-react && cp .env.example .env
pnpm install && pnpm dev`

const Home = () => {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()

  const primary = isAuthenticated
    ? { label: t("home.hero.go_to_dashboard"), href: ROUTES.DASHBOARD }
    : { label: t("home.hero.get_started"), href: ROUTES.REGISTER }

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-12 pb-20 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div className="flex flex-col items-start gap-6">
          <p className="flex items-center gap-2 font-mono text-xs tracking-wide text-muted-foreground uppercase">
            <span className="size-2 bg-signal" aria-hidden />
            {t("home.hero.eyebrow")}
          </p>
          <h1 className="text-4xl leading-[1.1] font-semibold text-balance sm:text-5xl">
            {t("home.hero.title")}
          </h1>
          <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
            {t("home.hero.subtitle")}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild size="lg">
              <Link to={primary.href}>{primary.label}</Link>
            </Button>
            {!isAuthenticated && (
              <Link
                to={ROUTES.LOGIN}
                className="group flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
              >
                {t("home.hero.sign_in")}
                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <RbacDemo />
          <p className="text-sm text-muted-foreground">
            {t("home.demo.caption")}
          </p>
        </div>
      </section>

      {/* Features, each with the code that backs it */}
      <section className="border-y bg-card">
        <div className="mx-auto w-full max-w-6xl px-4 py-20">
          <div className="mb-14 max-w-2xl">
            <h2 className="mb-3 text-2xl font-semibold sm:text-3xl">
              {t("home.features.title")}
            </h2>
            <p className="text-muted-foreground">
              {t("home.features.subtitle")}
            </p>
          </div>

          <ol className="flex flex-col divide-y">
            {FEATURES.map((f, i) => (
              <li
                key={f.id}
                className="grid gap-6 py-10 first:pt-0 last:pb-0 lg:grid-cols-[1fr_1.15fr] lg:gap-14"
              >
                <div className="flex gap-5">
                  <span className="font-mono text-sm text-signal">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="mb-2 text-lg font-semibold">
                      {t(`home.features.${f.id}.title`)}
                    </h3>
                    <p className="text-muted-foreground">
                      {t(`home.features.${f.id}.description`)}
                    </p>
                  </div>
                </div>
                <CodeBlock label={f.label} code={f.code} />
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Smaller things, listed plainly */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20">
        <h2 className="mb-8 text-2xl font-semibold">
          {t("home.extras.title")}
        </h2>
        <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXTRAS.map((key) => (
            <li key={key} className="border-t pt-4">
              <p className="font-medium">{t(`home.extras.${key}.title`)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(`home.extras.${key}.description`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Setup */}
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-8 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-14">
        <div className="flex flex-col items-start gap-4">
          <h2 className="text-2xl font-semibold sm:text-3xl">
            {t("home.setup.title")}
          </h2>
          <p className="text-muted-foreground">{t("home.setup.subtitle")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild>
              <Link to={primary.href}>{primary.label}</Link>
            </Button>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
            >
              {t("home.setup.repo")}
              <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
        <CodeBlock label={t("home.setup.terminal")} code={SETUP} />
      </section>
    </div>
  )
}

export default Home
