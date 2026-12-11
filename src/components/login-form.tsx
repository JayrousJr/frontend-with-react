import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Link, useNavigate } from "react-router"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
} from "@/components/ui/field"
import { TextField } from "@/components/form/text-field"
import { useAuth } from "@/context/auth-context"
import { login } from "@/services/auth"
import { setRootError } from "@/lib/form"
import { createLoginSchema, type LoginValues } from "@/lib/validations/auth"
import { ROUTES } from "@/routes/routeConstants"
import { useSettings } from "@/context/settings-context"
import { GoogleSignIn } from "@/components/google-sign-in"
import { useTranslation } from "react-i18next"
import { AuthSidePanel } from "@/components/auth-side-panel"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { login: authLogin } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { settings } = useSettings()

  const schema = useMemo(() => createLoginSchema(t), [t])
  const form = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  })

  async function onSubmit(values: LoginValues) {
    try {
      const { accessToken } = await login(values.email, values.password)
      await authLogin(accessToken)
      navigate(ROUTES.DASHBOARD, { replace: true })
    } catch (err) {
      setRootError(form.setError, err, t("general_error"))
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={form.handleSubmit(onSubmit)}>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-semibold">
                  {t("auth.login_message")}
                </h1>
                <p className="text-balance text-muted-foreground">
                  {t("auth.login_sub_message", { company: settings.appName })}
                </p>
              </div>
              <TextField
                control={form.control}
                name="email"
                label={t("auth.email")}
                type="email"
                placeholder="johndoe@email.com"
                autoComplete="email"
              />
              <TextField
                control={form.control}
                name="password"
                label={t("auth.password")}
                type="password"
                autoComplete="current-password"
                labelEnd={
                  <Link
                    to={ROUTES.FORGOT_PASSWORD}
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    {t("auth.forgot_password")}
                  </Link>
                }
              />
              <FieldError errors={[form.formState.errors.root]} />
              <Field>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting
                    ? t("auth.logging")
                    : t("auth.login")}
                </Button>
              </Field>
              <GoogleSignIn />
              {settings.allowSelfRegistration && (
                <FieldDescription className="text-center">
                  {t("auth.have_no_account")}{" "}
                  <Link to={ROUTES.REGISTER}>{t("auth.signup")}</Link>
                </FieldDescription>
              )}
            </FieldGroup>
          </form>
          <AuthSidePanel />
        </CardContent>
      </Card>
      <FieldDescription className="px-6 text-center">
        {t("auth.terms_message")} <a href="#">{t("auth.terms")}</a> {t("and")}{" "}
        <a href="#">{t("auth.policy")}</a>.
      </FieldDescription>
    </div>
  )
}
