import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
} from "@/components/ui/field"
import { TextField } from "@/components/form/text-field"
import { register } from "@/services/auth"
import { setRootError } from "@/lib/form"
import {
  createRegisterSchema,
  type RegisterValues,
} from "@/lib/validations/auth"
import { ROUTES } from "@/routes/routeConstants"
import { cn } from "@/lib/utils"
import { useSettings } from "@/context/settings-context"
import { GoogleSignIn } from "@/components/google-sign-in"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { AuthSidePanel } from "@/components/auth-side-panel"

export function SignupForm({ ...props }: React.ComponentProps<typeof Card>) {
  const [success, setSuccess] = useState(false)
  const { t } = useTranslation()
  const { settings } = useSettings()

  const schema = useMemo(
    () => createRegisterSchema(t, settings.passwordMinLength),
    [t, settings.passwordMinLength]
  )
  const form = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  })

  async function onSubmit(values: RegisterValues) {
    try {
      const res = await register(
        values.email,
        values.password,
        values.firstName,
        values.lastName
      )
      toast.success(res?.message)
      setSuccess(true)
    } catch (err) {
      setRootError(form.setError, err, t("auth.register_failed"))
    }
  }

  if (success) {
    return (
      <Card {...props}>
        <CardHeader>
          <CardTitle>{t("auth.email_verification_title")}</CardTitle>
          <CardDescription>
            {t("auth.email_verification_message")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to={ROUTES.LOGIN}>
            <Button className="w-full">{t("auth.login")}</Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={cn("flex flex-col gap-6")} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" onSubmit={form.handleSubmit(onSubmit)}>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-semibold">
                  {t("auth.signup_message")}
                </h1>
                <p className="text-sm text-balance text-muted-foreground">
                  {t("auth.signup_sub_message")}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <TextField
                  control={form.control}
                  name="firstName"
                  label={t("profile.first_name")}
                  placeholder="John"
                  autoComplete="given-name"
                />
                <TextField
                  control={form.control}
                  name="lastName"
                  label={t("profile.last_name")}
                  placeholder="Doe"
                  autoComplete="family-name"
                />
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
                autoComplete="new-password"
              />
              <TextField
                control={form.control}
                name="confirmPassword"
                label={t("auth.confirm_password")}
                type="password"
                autoComplete="new-password"
              />
              <FieldError errors={[form.formState.errors.root]} />
              <FieldGroup>
                <Field>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting
                      ? t("auth.creating")
                      : t("auth.signup")}
                  </Button>
                </Field>
              </FieldGroup>

              <GoogleSignIn />
              <FieldDescription className="text-center">
                {t("auth.have_account")}{" "}
                <Link to={ROUTES.LOGIN}>{t("auth.login")}</Link>
              </FieldDescription>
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
