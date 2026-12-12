import { redirect } from "react-router"
import { api, getAccessToken, setAccessToken } from "@/services/api"
import { fetchMe } from "@/services/auth"
import { ROUTES } from "@/routes/routeConstants"
import type { User } from "@/context/auth-context"

const AUTH_STRATEGY = import.meta.env.VITE_AUTH_STRATEGY

/**
 * The session is restored once per page load. StrictMode runs effects twice in
 * development, and a second refresh with the same cookie would fail: the first
 * one already rotated the token. It would also cost a second hit against the
 * backend's rate limit on /auth/refresh.
 */
let sessionRestore: Promise<User | null> | null = null

export function restoreSession(): Promise<User | null> {
  sessionRestore ??= (async () => {
    try {
      if (AUTH_STRATEGY === "session") {
        await api.get("/auth/me")
      } else {
        // The refresh token is an HttpOnly cookie the browser attaches
        // itself, so there is nothing to read or send from JS. A 401 here
        // means there is no session, or it expired.
        const { data } = await api.post<{ accessToken: string }>(
          "/auth/refresh"
        )
        setAccessToken(data.accessToken)
      }
      return await fetchMe()
    } catch {
      return null
    }
  })()
  return sessionRestore
}

/**
 * Route loaders run before ProtectedRoute renders, so on a fresh page load they
 * would call the API with no access token. Each protected loader waits for the
 * restore first, and sends people without a session to sign in.
 */
export function withSession<A extends { request: Request }, R>(
  loader: (args: A) => Promise<R>
): (args: A) => Promise<R> {
  return async (args) => {
    const user = await restoreSession()
    const signedIn = AUTH_STRATEGY === "session" ? user : getAccessToken()
    if (!signedIn) {
      const from = new URL(args.request.url).pathname
      throw redirect(`${ROUTES.LOGIN}?from=${encodeURIComponent(from)}`)
    }
    return loader(args)
  }
}
