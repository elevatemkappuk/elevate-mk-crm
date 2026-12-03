# Elevate MK Staff CRM

Minimal Angular foundation for the Elevate MK staff-facing CRM, backed by the Django session-authentication API at `http://localhost:8000/api/v1`.

## Local development

Run the frontend:

```bash
npm start
```

The Angular app serves at `http://localhost:4200/`.

## API base URL

The backend base URL is configured in:

- `src/environments/environment.ts`
- `src/environments/environment.development.ts`

Current local value:

```ts
http://localhost:8000/api/v1
```

Change that value per environment rather than hard-coding endpoint URLs in components or services.

## Authentication flow

This frontend uses Django server-side sessions, not JWT.

1. On app startup, `AuthService.initialize()` calls `GET /auth/me/`.
2. A `200` restores the authenticated user into client state.
3. A `401` marks the client unauthenticated without redirect loops.
4. Before login, the client calls `GET /auth/csrf/` to force Django to issue the `csrftoken` cookie.
5. Unsafe API requests send `X-CSRFToken` from the current `csrftoken` cookie and always use `withCredentials: true`.
6. Successful login creates the normal Django `sessionid` cookie.
7. Logout clears the server session and client auth state.

The frontend never stores `sessionid` manually in `localStorage` or `sessionStorage`.

## Staff access rules

Authenticated access to the CRM shell requires one of these backend role codes:

- `CRM_ADMIN`
- `CRM_MANAGER`
- `CRM_VIEWER`

Authenticated users without one of those roles are redirected to `/access-denied`.

## Shell and navigation

The Staff CRM now renders inside a persistent shell:

- `/people` is the default workspace route for CRM staff
- `/administration` is visible and accessible only to `CRM_ADMIN`
- `CRM_MANAGER` and `CRM_VIEWER` can use the CRM shell and People route, but do not see Administration
- the signed-in user area shows the linked person name and account email
- logout is available from the shell on desktop and mobile layouts

Events frontend scope, API integration, limitations, and verification status
are documented in [Events V1 — Staff CRM frontend](docs/events-frontend.md).

Routing intent:

- unauthenticated users go to `/login`
- authenticated non-staff users go to `/access-denied`
- authenticated CRM staff enter the shell and are redirected to `/people`

## Expected backend browser configuration

For browser testing from `http://localhost:4200` to `http://localhost:8000`, the Django API still needs:

- CORS configured to allow the exact origin `http://localhost:4200`
- credentialed cross-origin requests enabled
- `CSRF_TRUSTED_ORIGINS` including `http://localhost:4200`
- session and CSRF cookies left compatible with the local cookie-based flow

This frontend does not change backend CORS or CSRF settings.

## Quality checks

Run tests:

```bash
npm test -- --watch=false
```

Run a production build:

```bash
npm run build
```
## Playwright smoke test

The Playwright foundation uses Chromium and expects the Angular frontend and
Django API to be running locally. Configure the URL and a CRM admin account in
your shell; credentials are never stored in the repository.

```text
PLAYWRIGHT_BASE_URL=http://localhost:4200
E2E_ADMIN_EMAIL=...
E2E_ADMIN_PASSWORD=...
```

Run the authenticated CRM smoke tests with:

```sh
npx playwright test
```

The suite covers login-to-Dashboard, People directory access, an isolated
synthetic Contact create/archive flow, and logout session protection.
