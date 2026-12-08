import { useTranslation } from "react-i18next"
import {
  Form,
  Link,
  useActionData,
  useNavigation,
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
import { requestPasswordReset } from "@/services/auth"

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData()
  const email = formData.get("email") as string

  try {
    await requestPasswordReset(email)
    return { success: true }
  } catch {
    return { success: false, error: i18n.t("auth.forgot.error") }
  }
}

const ForgotPasswordPage = () => {
  const { t } = useTranslation()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"

  return (
    <AuthShell>
      <Card>
        {actionData?.success ? (
          <CardHeader>
            <CardTitle>{t("auth.email_verification_title")}</CardTitle>
            <CardDescription>{t("auth.forgot.sent")}</CardDescription>
          </CardHeader>
        ) : (
          <>
            <CardHeader>
              <CardTitle>{t("auth.forgot.title")}</CardTitle>
              <CardDescription>{t("auth.forgot.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Form method="post">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="email">{t("auth.email")}</FieldLabel>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                    />
                    {actionData?.error && (
                      <p className="text-sm text-destructive">
                        {actionData.error}
                      </p>
                    )}
                  </Field>
                  <Field>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting
                        ? t("actions.sending")
                        : t("auth.forgot.submit")}
                    </Button>
                  </Field>
                </FieldGroup>
              </Form>
            </CardContent>
          </>
        )}
      </Card>
      <FieldDescription className="mt-6 text-center">
        <Link to={ROUTES.LOGIN}>{t("auth.back_to_login")}</Link>
      </FieldDescription>
    </AuthShell>
  )
}

export default ForgotPasswordPage
