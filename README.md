# React Frontend Template

A React 19, Vite and TypeScript starter with sign-in, roles, permissions and an admin dashboard. It is the frontend half of the [NestJS GraphQL backend template](../backend/nestjs-graphql-template); clone both and run them side by side.

## Stack

- React 19, Vite 7, TypeScript
- React Router v7: `createBrowserRouter`, data loaders, lazy-loaded routes
- Tailwind CSS v4 with shadcn components (Radix and base-ui underneath)
- react-i18next, with English and Swahili included
- Axios for REST calls (auth, file upload and download) and a small GraphQL wrapper for the rest

## Getting started

```bash
git clone <repo-url> my-app
cd my-app
bash setup.sh
pnpm dev
```

`setup.sh` asks for a project name, a display name and your backend URL. It then removes the template's git history and starts a new repo, renames the project in `package.json` and `index.html`, writes `.env`, installs dependencies, makes a first commit and deletes itself.

To do the same by hand:

```bash
rm -rf .git && git init
# rename "frontend-react-template" in package.json and the titles in index.html
pnpm install
cp .env.example .env
pnpm dev
```

The app needs the backend template running (its README covers setup). Point the frontend at it in `.env`:

| Variable             | What it does                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL`       | REST base URL, used for auth and file upload/download                                                  |
| `VITE_GRAPHQL_URL`   | GraphQL gateway endpoint                                                                               |
| `VITE_AUTH_STRATEGY` | `"jwt"` or `"session"`. Decides how the session is restored and how requests send credentials          |
| `VITE_APP_NAME`      | Name shown in the header, footer and page titles                                                       |
| `VITE_SENTRY_DSN`    | Optional. Turns on Sentry error reporting. The SDK is loaded lazily, so leaving it empty costs nothing |
| `VITE_SITE_URL`      | The site's public origin. Required in production for canonical and Open Graph URLs (see SEO)           |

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
| `pnpm prerender`  | Render public routes to static HTML (see SEO)  |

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

Loaders go on the route object, not inside components. The template uses three kinds:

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

In jwt mode the access token lives in memory only (`src/services/api.ts`), and the refresh token is an `HttpOnly; SameSite=Strict` cookie. JavaScript can read neither, so a script injected through XSS can't steal a long-lived credential. After a reload there is no token in memory, and `AuthProvider` swaps the cookie for a new access token. HTML written by users still has to be sanitized before rendering; `campaign-details.tsx` and `blog-post.tsx` run it through `DOMPurify.sanitize`.

`useAuth()` returns `{ isLoading, isAuthenticated, user, login, logout, refreshUser }`.

`AuthProvider` is also the only place that syncs the language. It applies `user.preferredLocale` to i18next and saves it, so a user gets the same language on every device once signed in. Every REST and GraphQL request sends the current language in an `x-lang` header, and the backend uses it for error messages, emails and notifications.

### Google sign-in

"Continue with Google" sends the browser to the backend's `/auth/google`. Google sends the user back to `/auth/callback` (`src/pages/auth/oauth-callback.tsx`) with the tokens in the URL fragment. That page removes them from the browser history, stores the session and opens the dashboard. The route sits outside `PublicOnlyRoute` because the user goes from signed out to signed in while it's open. The backend needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them it answers `/auth/google` with a 404, so hide the button if you don't use Google sign-in.

## Data layer

GraphQL requests go through `gql()` in `src/services/api.ts`. It adds the auth and `x-lang` headers, and it throws `GraphQLRequestError` when the server answers `200` but the body has an `errors` array. REST calls (auth, file upload and download) use the `api` axios instance, which shares the same request interceptor.

GraphQL documents are kept in `src/services/queries.ts` and `src/services/mutations.ts`. Each domain has a service file (`users.ts`, `campaigns.ts` and so on) with typed functions around `gql()`. Add new domains the same way instead of calling `gql` from components or loaders.

## Forms

Forms use react-hook-form and zod with the shadcn `Field` components. `login-form.tsx` and `signup-form.tsx` are the examples to copy.

1. Put a schema factory in `src/lib/validations/`. It takes `t`, so error messages are translated, and it follows the backend's DTO rules (the 8-character password minimum, for example) so the form never accepts something the API will reject. Create it with `useMemo(() => createLoginSchema(t), [t])` and pass it to `zodResolver`.
2. Use `TextField` (`src/components/form/text-field.tsx`) for text inputs and `ComboboxField` (`src/components/form/combobox-field.tsx`) for selects. Each one renders the label, the control and the inline error.
3. Send backend errors to the form's root error with `setRootError(form.setError, err, fallback)` from `src/lib/form.ts`, and show them with `<FieldError errors={[form.formState.errors.root]} />`. The backend already translated the message through `x-lang`, so show it as it is.
4. Use `form.formState.isSubmitting` to disable the submit button. There's no need for a separate `useState`.

## Selects

Every select in the app is a combobox: `ComboboxSelect` in `src/components/ui/combobox-select.tsx`, built on the base-ui Combobox. Inside forms, use `ComboboxField`. There is no Radix `Select` or native `<select>` left in the template.

- `searchable={false}` hides the search box, which suits short lists like page size.
- `trigger` lets you use your own button, as the language and team switchers do.
- `footer` adds an action under the list, such as "Add team".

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

All visible text, including aria-labels and error messages from route actions, goes through i18next. Outside components, use `i18n.t`. Keep `src/config/locales/en/translation.json` and `sw/translation.json` on the same keys.

## SEO

Public pages are set up for search engines. Everything behind sign-in is excluded.

### Metadata per route

SEO settings sit on the route, next to its loader and guards:

```tsx
{
  path: ROUTES.BLOG,
  loader: async () => ({ posts: await fetchPublishedPosts() }),
  handle: { seo: { title: "Blog", description: "Latest articles." } },
}
```

`handle.seo` is either a plain object or a function of the loader data. The `/blog/:slug` route uses a function to build the title, canonical URL, OG image and Article JSON-LD from the post. `RouteSeo` is rendered once per layout and merges the `seo` handles of all matched routes, with the deepest one winning, so a page can override its layout. The `/auth/*` and `ProtectedRoute` groups set `noindex` for everything under them, so no dashboard page ends up in search results.

`Seo` writes the tags directly to `<head>` instead of rendering them as JSX. React 19 can hoist `<title>` and `<meta>` itself, but lazy routes suspend and remount, and that left old tags behind: one production build ended up with four `<title>` elements. Updating each tag in place by selector keeps exactly one of each.

The tags it writes: title, description, canonical, robots, Open Graph and Twitter cards, `hreflang` alternates with `x-default`, and JSON-LD (`organizationJsonLd`, `websiteJsonLd`, `articleJsonLd` and `breadcrumbJsonLd` in `src/lib/seo.ts`).

### Prerendering

This is a client-rendered SPA, so every route starts as the same empty `index.html`. Googlebot runs JavaScript. The crawlers behind link previews on Facebook, X, LinkedIn, WhatsApp and Slack don't, so without prerendering every shared link shows the generic site tags. `pnpm prerender` opens the public routes in headless Chrome and saves the resulting HTML into `dist/`:

```bash
pnpm build
PRERENDER_ROUTES=/,/blog,/blog/my-post pnpm prerender
```

The prerender server uses port 4173 (change it with `PRERENDER_PORT`). Route loaders call the API during rendering, and that origin is already in the backend's `CORS_ORIGINS`. Only public routes need prerendering, since signed-in pages are noindex anyway.

`robots.txt` and `sitemap.xml` are generated by the backend from live content (see its README). `public/robots.txt` is a fallback, and `nginx.conf` has an optional block that serves both from the site's own domain.

Set `VITE_SITE_URL` in production. Canonical and OG URLs must be absolute, and the fallback (the current page origin) gives the wrong value during prerendering.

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

## Getting template updates

A project made from this template has no connection back to it. Your copy is yours, and it will drift. There are three ways to bring in later template changes:

1. **Read the releases.** Each [release](https://github.com/JayrousJr/frontend-with-react/releases) says what changed and how to apply it to an existing project. Commits are small and use conventional messages, so you can cherry-pick single changes.

2. **Add the template as a remote.** This works best if you do it right after creating the project:

   ```bash
   git remote add template git@github.com:JayrousJr/frontend-with-react.git
   # when the template has updates:
   git fetch template
   git merge template/main --allow-unrelated-histories
   ```

   Files you haven't touched merge cleanly. Files you changed show up as conflicts for you to resolve.

3. **Get sync pull requests.** Install [`actions-template-sync`](https://github.com/AndreasAugustin/actions-template-sync) in your project, and template changes arrive as pull requests on a schedule.

Once a project has changed a lot, merging the whole template stops being practical. At that point most people read the release diffs and copy what they want.

## Before you ship

Some content describes the template itself. Replace it before a real release:

- In `src/lib/exports.ts`: `teams` (the team switcher), `navSubmain` (the "Departments" links, which point to `#`), `footerSocialLinks` and `REPO_URL`.
- The home page text is under `home.*` in `src/config/locales/*/translation.json`. The page itself, including the role demo and the code samples, is `src/pages/guests/home.tsx` plus `src/components/home/`.
- `index.html` has generic title, description and Open Graph tags. Update them, including `og:url` and `og:image`.
- `public/logo.png` is the template logo. It is also the favicon and the OG image.
- English and Swahili are included. Add or remove locale files in `src/config/locales/` and register them in `src/config/i18n.ts`.
- `LICENSE` has the template author's name. Use your own license, or keep MIT with your name in it.
