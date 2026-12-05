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

1. On app startup, `AuthService.initialize()` calls `GET /auth/me/`; a `200` restores the user and staff access, then bootstraps CSRF. A `401` leaves the client unauthenticated. If only CSRF bootstrap fails, the restored read session remains available, while unsafe requests wait for a later successful bootstrap.
2. Login bootstraps CSRF before posting credentials and bootstraps again after success. The second token is used by subsequent unsafe requests. Successful login creates the normal Django `sessionid` cookie.
3. A central HTTP interceptor adds credentials and a CSRF header to unsafe requests targeting the configured API origin and API path. If no current token is available, it bootstraps one; concurrent requests share that bootstrap. A failed bootstrap returns a generic preparation error and the unsafe request is not dispatched.
4. A CSRF-specific `403` invalidates the current token and starts a shared refresh for later requests. The failed request is returned to its caller and is never replayed automatically; retry it explicitly after handling the error.
5. Logout clears client authentication and invalidates CSRF state before bootstrapping and sending the logout `POST`. If bootstrap or logout fails, the client remains logged out; server-side session invalidation requires the API to receive and process logout successfully.

The frontend never stores `sessionid` manually in `localStorage` or `sessionStorage`.
See [CRM session and CSRF lifecycle](docs/DEPLOYMENT.md#crm-session-and-csrf-lifecycle) for token invalidation, cross-origin requirements, and regression coverage and validation results.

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
