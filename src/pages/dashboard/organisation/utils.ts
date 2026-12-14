import { ROUTES } from "@/routes/routeConstants"

export const salaryScalePath = (uniqueId: string) =>
  ROUTES.SALARY_SCALE_DETAILS.replace(":uniqueId", uniqueId)
