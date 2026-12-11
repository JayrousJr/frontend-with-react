import { useTranslation } from "react-i18next"
import {
  Form,
  Link,
  redirect,
  useActionData,
  useNavigation,
  useSearchParams,
  type ActionFunctionArgs,
} from "react-router"

import { AuthShell } from "@/components/auth-shell"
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import i18n from "@/config/i18n"
import { ROUTES } from "@/routes/routeConstants"
import { resetPassword } from "@/services/auth"
import { useSettings } from "@/context/settings-context"

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData()
  const token = formData.get("token") as string
  const password = formData.get("password") as string
  const confirmPassword = formData.get("confirmPassword") as string

  if (password !== confirmPassword) {
    return { error: i18n.t("auth.passwords_no_match") }
  }

  try {
    await resetPassword(token, password)
    return redirect(ROUTES.LOGIN)
  } catch {
    return { error: i18n.t("auth.reset.expired") }
  }
}

const ResetPasswordPage = () => {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const [searchParams] = useSearchParams()

  const token = searchParams.get("token")
  const isSubmitting = navigation.state === "submitting"

  if (!token) {
    return (
      <AuthShell>
        <Card>
          <CardHeader>
            <CardTitle>{t("auth.reset.invalid_title")}</CardTitle>
            <CardDescription>{t("auth.reset.invalid_message")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link to={ROUTES.FORGOT_PASSWORD}>
                {t("auth.reset.request_new")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </AuthShell>
    )
  }

  return (
    <AuthShell>
      <Card>
        <CardHeader>
          <CardTitle>{t("auth.reset.title")}</CardTitle>
          <CardDescription>{t("auth.reset.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form method="post">
            <input type="hidden" name="token" value={token} />
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="password">
                  {t("password.new_password")}
                </FieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={settings.passwordMinLength}
                  required
                />
                <FieldDescription>
                  {t("validation.password_min", {
                    count: settings.passwordMinLength,
                  })}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="confirmPassword">
                  {t("auth.confirm_password")}
                </FieldLabel>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </Field>
              {actionData?.error && (
                <p className="text-sm text-destructive">{actionData.error}</p>
              )}
              <Field>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? t("actions.saving") : t("auth.reset.submit")}
                </Button>
              </Field>
            </FieldGroup>
          </Form>
        </CardContent>
      </Card>
      <FieldDescription className="mt-6 text-center">
        <Link to={ROUTES.LOGIN}>{t("auth.back_to_login")}</Link>
      </FieldDescription>
    </AuthShell>
  )
}

export default ResetPasswordPage
