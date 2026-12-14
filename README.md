# HRMS frontend

The React 19, Vite and TypeScript client for the HRMS. It talks to the Rust backend in `../backend` over GraphQL, with REST only for sign-in cookies and files.

## Stack

- React 19, Vite 7, TypeScript
- React Router v7: `createBrowserRouter`, data loaders, lazy-loaded routes
- Tailwind CSS v4 with shadcn components (Radix and base-ui underneath)
- react-i18next, with English and Swahili included
- Axios for REST calls (auth, file upload and download) and a small GraphQL wrapper for the rest

## Getting started

Start the backend first (see `../backend/README.md`), then:

```bash
pnpm install --ignore-workspace
cp .env.example .env
pnpm dev
```

Point the frontend at the backend in `.env`:

| Variable             | What it does                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL`       | REST base URL, used for auth and file upload/download                                                               |
| `VITE_GRAPHQL_URL`   | GraphQL gateway endpoint                                                                                            |
| `VITE_AUTH_STRATEGY` | `"jwt"` or `"session"`. Decides how the session is restored and how requests send credentials                       |
| `VITE_SENTRY_DSN`    | Optional. Turns on Sentry error reporting. The SDK is loaded lazily, so leaving it empty costs nothing              |
| `API_PROXY_TARGET`   | Where the dev and preview servers send `/api` and the socket, e.g. `http://localhost:3005`. Not sent to the browser |

### Using it from other computers

The dev and preview servers listen on every network interface and pass `/api`
and `/socket.io` on to `API_PROXY_TARGET`. With `VITE_API_URL="/api"` and
`VITE_GRAPHQL_URL="/api/graphql"` (the defaults in `.env.example`), the
browser reaches the API through the address it opened the app on. Another
computer on the network then only needs `http://<this machine's IP>:<port>`,
and the backend port can stay closed. If a firewall is on, open the frontend
port, for example `sudo ufw allow from 192.168.0.0/16 to any port 5173 proto tcp`.
Links in emails come from the backend's `FRONTEND_URL`, so set that to the
network address as well if people open them from other machines.

## Scripts

| Script            | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `pnpm dev`        | Start the Vite dev server                      |
| `pnpm build`      | Typecheck with `tsc -b`, then build with Vite  |
| `pnpm typecheck`  | `tsc --noEmit`                                 |
| `pnpm lint`       | Run ESLint on the whole project                |
| `pnpm format`     | Run Prettier, including Tailwind class sorting |
| `pnpm test`       | Run the Vitest suite once                      |
| `pnpm test:watch` | Run Vitest in watch mode                       |
| `pnpm preview`    | Serve the production build locally             |

## Routing

All routing lives in `src/routes/routes.tsx`, which builds a single `createBrowserRouter` tree. To add a page you add one entry there. Lazy loading, guards, loaders, layouts and error boundaries come from where the entry sits in the tree, so you don't wire them up per page. Path strings come from `src/routes/routeConstants.ts`; don't type a path by hand in a route or a link.

### Route guards

Guards are components that render `<Outlet/>`, and they stack through nesting:

- `PublicOnlyRoute` sends signed-in users away from `/auth/*`.
- `ProtectedRoute` sends signed-out users to the home page and remembers where they were going.
- `RoleRoute` takes `allowedRoles: UserRole[]`.
- `PermissionRoute` takes `requiredPermissions: Permission[]`. The user needs all of them, not just one.

`RoleRoute` and `PermissionRoute` sit inside `ProtectedRoute`, so the sign-in check always runs first.

### Lazy loading

The route tree never imports a page directly. `lazyPage()` wraps the `import()` call, and `LazyBoundary` supplies the `Suspense` fallback.

### Loaders

Loaders go on the route object, not inside components. The app uses three kinds:

1. No loader, for static pages.
2. Search-param loaders, which read `request.url`. List and filter pages use these.
3. Segment-param loaders, which get `{ params }` as their argument (the user details page, for example).

Don't call `useParams` in a loader. It is a React hook and only works inside components.

### Error boundaries

Each top-level route group uses `RouterErrorBoundary` as its error element. It looks at the error and picks a screen:

- If a JS chunk fails to load (usually old chunk names after a redeploy), it asks the user to reload.
- A 404 or 403 route response shows the matching error page.
- Anything else shows a generic error page and is reported to Sentry if it's configured.

## Roles and permissions

Every `User` has two separate things:

- a `role` (`"admin" | "user" | "manager"`), a coarse label for navigation, grouping and defaults
- `permissions: Permission[]`, strings from the backend such as `"users.delete"`

They are checked independently, and a page or button can require either or both. The frontend only checks whether a permission is in the list. It never works out permissions from the role.

Access is enforced in two places:

- **Pages** (`src/routes/`): `RoleRoute` and `PermissionRoute` redirect to `/403` when the whole page is off limits.
- **Pieces of a page** (`src/hocs/`): `withRole` and `withPermission` render nothing, with no redirect. Use them for buttons and panels that shouldn't appear. The same folder has `withLoading` (swaps in a skeleton) and `withErrorBoundary` (keeps one broken component from taking down the page).

The admin role skips every permission check, exactly like the backend's `PermissionsGuard` (see `src/lib/permissions.ts`). The sidebar follows the same rule: `NavMain` drops links the user can't open, so someone without `users.read` never sees "Users". That is a convenience on top of the route guards. The guards are what actually block access.

## Auth

`AuthProvider` (`src/context/auth-context.tsx`) restores the session once when the app loads. What it does depends on `VITE_AUTH_STRATEGY`:

- `"session"`: `GET /auth/me`, sending cookies.
- `"jwt"`: `POST /auth/refresh`. The browser sends the HttpOnly refresh-token cookie the backend set at sign-in.

In jwt mode the access token lives in memory only (`src/services/api.ts`), and the refresh token is an `HttpOnly; SameSite=Strict` cookie. JavaScript can read neither, so a script injected through XSS can't steal a long-lived credential. After a reload there is no token in memory, and `AuthProvider` swaps the cookie for a new access token.

The sign-in and sign-up cards show the organisation's logo from System settings on their right-hand panel. Nobody is signed in yet, so it comes from the public `GET /api/branding/logo`; without an uploaded logo, the app icon and name stand in.

`useAuth()` returns `{ isLoading, isAuthenticated, user, login, logout, refreshUser }`.

`AuthProvider` is also the only place that syncs the language. It applies `user.preferredLocale` to i18next and saves it, so a user gets the same language on every device once signed in. Every REST and GraphQL request sends the current language in an `x-lang` header, and the backend uses it for error messages, emails and notifications.

### Google sign-in

"Continue with Google" sends the browser to the backend's `/auth/google`. Google sends the user back to `/auth/callback` (`src/pages/auth/oauth-callback.tsx`) with the tokens in the URL fragment. That page removes them from the browser history, stores the session and opens the dashboard. The route sits outside `PublicOnlyRoute` because the user goes from signed out to signed in while it's open. The backend needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them it answers `/auth/google` with a 404, so hide the button if you don't use Google sign-in.

## Data layer

GraphQL requests go through `gql()` in `src/services/api.ts`. It adds the auth and `x-lang` headers, and it throws `GraphQLRequestError` when the server answers `200` but the body has an `errors` array. REST calls (auth, file upload and download) use the `api` axios instance, which shares the same request interceptor.

GraphQL documents are kept in `src/services/queries.ts` and `src/services/mutations.ts`. Each domain has a service file (`users.ts`, `settings.ts` and so on) with typed functions around `gql()`. Add new domains the same way instead of calling `gql` from components or loaders.

## Forms

Forms use react-hook-form and zod with the shadcn `Field` components. `login-form.tsx` and `signup-form.tsx` are the examples to copy.

1. Put a schema factory in `src/lib/validations/`. It takes `t`, so error messages are translated, and it follows the backend's DTO rules (the 8-character password minimum, for example) so the form never accepts something the API will reject. Create it with `useMemo(() => createLoginSchema(t), [t])` and pass it to `zodResolver`.
2. Use `TextField` (`src/components/form/text-field.tsx`) for text inputs and `ComboboxField` (`src/components/form/combobox-field.tsx`) for selects. Each one renders the label, the control and the inline error.
3. Send backend errors to the form's root error with `setRootError(form.setError, err, fallback)` from `src/lib/form.ts`, and show them with `<FieldError errors={[form.formState.errors.root]} />`. The backend already translated the message through `x-lang`, so show it as it is.
4. Use `form.formState.isSubmitting` to disable the submit button. There's no need for a separate `useState`.

## Selects

Every select in the app is a combobox: `ComboboxSelect` in `src/components/ui/combobox-select.tsx`, built on the base-ui Combobox. Inside forms, use `ComboboxField`. There is no Radix `Select` or native `<select>` left in the app.

- `searchable={false}` hides the search box, which suits short lists like page size.
- `trigger` lets you use your own button, as the language and team switchers do.
- `footer` adds an action under the list, such as "Add team".
- `onSearchChange` searches on the server: it gets the text as the user types, and the list shows the options you pass without filtering them. `EmployeePicker` (`src/components/employee-picker.tsx`) uses it, in the leave and shift swap dialogs.

The mouse and the arrow keys move the same highlight, so combobox items should not get their own `hover:` styles. Inside a Radix `Dialog` or `Sheet`, the dropdown renders within the dialog (`src/lib/portal-container.ts`). Without that, the dialog's focus trap and outside-click handling would swallow clicks on the list.

Menus that run actions, like the user menu or row actions, are still `DropdownMenu`. They don't pick a value.

## File uploads

`FileUpload` (`src/components/file-upload.tsx`) is the uploader to use. It is built from the `Attachment` components in `components/ui/attachment.tsx`: a dashed drop zone, plus a card for each file. `settings/profile-tab.tsx` shows it in use.

```tsx
<FileUpload
  accept="image/*"
  maxSize={MAX_UPLOAD_SIZE}
  onUpload={async (file, { onProgress, signal }) => {
    await uploadAvatar(file, { onProgress, signal })
  }}
/>
```

- `onProgress` is connected to axios `onUploadProgress`, so the percentage on the card is the real one.
- `signal` is an `AbortSignal`. Pass it to axios and the ✕ on a running upload cancels the request.
- If `onUpload` throws, the card shows the error message and a retry button. Files that are too big or the wrong type are rejected before any request is sent.
- Images get a thumbnail that is dimmed while uploading.

Keep `maxSize` equal to the backend's `MAX_FILE_SIZE` (`storage.constants.ts`). `MAX_UPLOAD_SIZE` in `src/services/account.ts` is set to the same 10 MB.

## Design

The theme is in `src/index.css`: a warm off-white background, near-black text and one orange accent called `signal` (`bg-signal`, `text-signal`), with a matching dark mode. Primary buttons are black. The orange is kept for a few things: focus rings, the route progress bar and small markers. Headings use JetBrains Mono and body text uses Geist. Corners are 6px. All animation is turned off for users who set reduced motion.

The 403, 404, crash and "new version" screens share `src/components/status-page.tsx`. The smaller auth screens (forgot password, reset password) share `src/components/auth-shell.tsx`.

Month fields use `MonthPicker` (`src/components/form/month-picker.tsx`) instead of `<input type="month">`, which looks different in every browser. Long history logs in side sheets are a timeline (`HistoryList`), not a table, because the sheet is narrow.

The primary colour comes from System settings (Branding and documents). `applyBrand` (`src/lib/brand.ts`) sets it on `<html>` when the public settings load, with white or black text, whichever reads better. So use `bg-primary`/`text-primary` and don't hard-code the orange. The sidebar marks the current page with `matchScore` (`src/lib/nav-match.ts`): the most specific menu link wins, query string included. Toasts are coloured by type and have a close button (`src/components/ui/sonner.tsx`).

Printable documents are PDFs the server makes. `PdfButtons` (`src/components/pdf-buttons.tsx`) gives a page Print and Download PDF buttons for a server path such as `payslipPdfPath(id)`. Don't add `window.print()` pages.

All visible text, including aria-labels and error messages from route actions, goes through i18next. Outside components, use `i18n.t`. Keep `src/config/locales/en/translation.json` and `sw/translation.json` on the same keys.

## Settings

The system name, default language, timezone, currency, date format and sign-in rules come from the backend's settings, not from `.env`. `SettingsProvider` (`src/context/settings-context.tsx`) loads them with `getPublicSettings` before sign-in, and the date and currency helpers in `src/lib/format.ts` follow them. Administrators change them at `/system-settings`; users without `settings.manage` see the page read-only.

The sign-up link and page appear only when self-registration is on, and the Google button only when Google sign-in is on and the server has Google credentials.

## Imports

`/imports` lists the imports the user may run, and `/imports/:kind` runs one (`src/pages/dashboard/imports`). The page downloads the server's Excel template, reads the filled file in the browser with a progress bar, and sends it as base64 to `runImport`: first as a check, then, once every row passes, for real. Problems are listed per row against the column's header as the template shows it. The employee list and the leave balances page link to their imports, and the sidebar has an Imports group with one entry per import the user may run.

## Approvals

`/approvals` lists what is waiting for the signed-in user, with Approve and Send back, and `/approvals/flows` (for `approvals.configure`) sets up each process's steps (`src/pages/dashboard/approvals`). Leave requests, contracts, exits and pay runs show an Approval flow card with each step, who decided it, and who the record is waiting for now (`src/components/approval-panel.tsx`, loaded by `useApproval`). Their approve buttons follow the flow's `canDecide` instead of the permission. Profile changes and shift swaps have a Waiting for column. A user's page links the account to its employee, and the positions list marks the position that heads its unit; line manager and unit head steps depend on both.

## Shifts

Rosters live under `/shifts` (`src/pages/dashboard/shifts`). A roster page shows staff down the side and days across, with weekends and holidays shaded, leave marked and a red dot on days with a working-time problem; the problems are also listed under the grid. On a draft, pick a shift type in the toolbar and click days to set it, or Clear to make a day off. Changes stay on the page, outlined, until you press Save, which sends them in one `setRosterShifts` call. Fill from pattern lays a rotation over the staff you tick, with each one starting a set number of days later if you want them staggered. On a published roster, clicking a shift from today on opens the swap dialog. Swaps are at `/shifts/swaps`, and shift types and patterns at `/shifts/setup`. Employee pages have a Shifts tab for people with `shifts.read`.

## Live notifications

`NotificationBell`, in the dashboard header, shows an unread count and a list in a popover. It connects to the backend's Socket.io gateway through `src/lib/socket.ts` (one shared connection, authenticated with the JWT). New `notification` events are added to the top of the list and shown as a toast.

Notifications arrive as translation keys with JSON-encoded parameters (`titleKey`, `messageKey`, `params`) and are shown in the user's current language. To add a new kind of notification, add its strings under `notifications.*` in each locale file. The socket needs a JWT access token, so with the `"session"` strategy the bell only loads notifications when the page opens and doesn't receive live updates.

## Tests

Vitest runs two kinds of test:

- **Plain logic**, in the default Node environment: `src/lib/permissions.test.ts`, `src/lib/format.test.ts` and `src/lib/validations/auth.test.ts`. `src/config/i18n.ts` reads `localStorage` when it is imported, so a test that imports it, even indirectly, has to mock it (as `format.test.ts` does) or run in jsdom.
- **Components**, in jsdom with `@testing-library/react`. Add `// @vitest-environment jsdom` at the top of the file to switch it on. `src/components/form/text-field.test.tsx` is the example: it renders a real form with react-hook-form and zod, mocks nothing, and checks what the user would see. `vitest.setup.ts` adds the jest-dom matchers and cleans up after each test.

## Adding components from shadcn or 21st.dev

`components.json` configures the shadcn CLI so new components go into `src/` with the right import aliases. The `@21st-dev` registry reads its token from the `API_KEY_21ST` environment variable. Set it in your shell before running `npx shadcn add @21st-dev/...`, and never write the token into `components.json`.

## Deployment

`pnpm build` puts a static SPA in `dist/`. Because routing uses `createBrowserRouter`, the server has to send unknown paths to `index.html`. If it doesn't, refreshing any page other than the home page returns a 404.

- **Docker.** The `Dockerfile` builds the app and serves it with nginx. `nginx.conf` includes the SPA fallback, gzip and long caching for hashed assets. Vite reads env vars when it builds, not when the container starts, so pass them as build args:

  ```bash
  docker build \
    --build-arg VITE_API_URL=https://api.example.com/api \
    --build-arg VITE_GRAPHQL_URL=https://api.example.com/api/graphql \
    -t my-frontend .
  docker run -p 8080:80 my-frontend
  ```

- **Netlify, Vercel, Cloudflare Pages.** Use their SPA preset, or add a one-line rewrite in `_redirects` or `vercel.json`.
- **Plain nginx.** `nginx.conf` in the repo root has the full config. The line that matters:

  ```nginx
  location / {
    try_files $uri /index.html;
  }
  ```

`vite.config.ts` splits the largest third-party packages (React, motion, i18next, charts) into their own chunks. Changing your own code then doesn't force users to download those again. If a deploy removes a chunk that an open tab still needs, `RouterErrorBoundary` asks the user to reload.

## Before you ship

- `index.html` has a generic title and description, and `public/logo.png` is still the template logo (also used as the favicon). The name shown in the app comes from System settings.
- English and Swahili are included. Add or remove locale files in `src/config/locales/` and register them in `src/config/i18n.ts`, and keep the backend's `locales/` in step.
- `LICENSE` is MIT. Change it if the organisation needs different terms.
