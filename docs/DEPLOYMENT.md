# Railway deployment

## Phase 3G.2 hardening evidence — 2026-12-15

The complete CRM unit suite was executed after the current working-tree
corrections: **160 test files and 1,205 tests passed, with 0 failures and 0
skips**. The initial run identified three non-production regressions: two
out-of-date Event UI assertions and one standalone component spec that created
an Angular signal-input component outside an injection context. The fixes were
limited to those test fixtures/spec setup; no application behavior, API
contract, authorization rule or capability boundary changed.

Application and specification TypeScript checks passed, dependency consistency
was verified with the installed lockfile-resolved tree, and the Angular
production build passed. The build continues to report existing component CSS
budget warnings; these are warnings below the configured error threshold and
are not release-blocking defects for this stage. No browser or staging
verification was performed.

The independent OWASP CRM review identified and the remediation added
capability guards to all five People routes (`PERSON_DEMOGRAPHIC_READ`) and all
three Marketing routes (`PERSON_CONTACT_READ`). The reassessment resolved the
CRM route-boundary finding with no new CRM security blocker. These guards are
defense in depth; backend authorization, ownership and privacy projection
enforcement remain required and are outside this repository stage. AUTH-001
remains an accepted risk; Django Admin and backend behavior are outside this
repository scope.

## H7 final-hardening evidence

The supplied H7 acceptance evidence records the current CRM baseline as 123
frontend test files, **885 passed, 0 failed, 0 skipped**, with application and
specification TypeScript validation and the Angular production build passing.
Existing CSS budget warnings remain non-blocking. This documentation-only
reconciliation did not rerun automated tests or deployment verification.

The CRM is an Angular 21 browser application. It does not define an Angular
SSR/server target, so Railway should build the browser bundle and serve the
static files with `serve`.

Configure the Railway service root as `elevate-mk-crm`.

## Phase 3G.4 cross-application acceptance — 2026-12-15

The CRM contract review found no frontend/API mismatch in the final Event,
Membership, ticket, session, CSRF, or login-throttle surfaces. The CRM Phase
3G.2 baseline remains 160 test files and 1,206 tests passed, with application
and specification TypeScript checks and the production build passing. The
existing CSS budget warnings remain non-blocking. `npm audit --json` reported
zero known vulnerabilities.

The backend remains authoritative for authentication, capability checks,
ownership, eligibility, ticket validity, and stale-revision handling. CRM does
not implement throttle enforcement or authorization locally; production
acceptance still requires the API's shared throttle storage, gateway abuse
controls, HSTS, worker/Brevo verification, approved feature flags, and
authenticated staging/browser checks.

AUTH-001 remains an accepted risk. Django Admin and backend behavior were not
changed by this frontend review.

## CRM testing and regression acceptance

Testing standards below are **mandatory** unless marked recommended. They
govern test quality and acceptance; the current GitHub checks and runtime
versions are maintained in the authoritative
[`Frontend validation` workflow](../.github/workflows/frontend-validation.yml)
and are linked here rather than copied as a second versioned checklist.

### Mandatory test isolation and async behavior

- Each test initializes the state and dependencies it needs and cleans up what
  it changes. Do not rely on another test, suite order, or a shared module
  singleton retaining a particular value. Reset mock calls and implementations
  when either can affect later tests.
- Prefer an injected adapter or service for external dependencies when module
  mocking is unreliable. Tests must inject and exercise the same exact adapter
  instance used by the subject under test. The PDF preview provides a verified
  example: [`DOCUMENT_PREVIEW_PDF_ENGINE`](../src/app/shared/ui/document-preview-pdf-engine.ts)
  is injected by the Angular unit-test setup and supplied as a test provider in
  [`document-preview.component.spec.ts`](../src/app/shared/ui/document-preview.component.spec.ts).
- This repository's [`angular.json`](../angular.json) selects Angular's unit
  test builder; in the current lockfile-resolved builder
  ([`package-lock.json`](../package-lock.json)), Vitest module isolation is
  disabled. Recheck that behavior when Angular or Vitest is upgraded. A cached
  component import can retain the real library dependency while a later module
  mock supplies a different instance to the spec. Prefer explicit injection so
  the component and assertions share one instance. Do not globally enable
  isolation just to mask test-order coupling without assessing the performance
  and architectural consequences.
- Avoid brittle module mocks, shared mutable module state, and prototype-level
  stubs that can leak between tests. If a global or prototype must be changed,
  restore it in guaranteed cleanup. Prefer a local injected seam.
- Coordinate asynchronous work with explicit signals, deferred promises,
  awaited operations, or the test runner's condition-based wait utilities.
  Do not synchronize by sleeping, arbitrary timeouts, or draining guessed
  numbers of microtasks. The PDF preview spec demonstrates deferred promises
  that signal when a particular operation starts or completes.
- Consume and assert on expected rejected promises (for example with an
  awaited rejection assertion). Unhandled promise rejections are test failures;
  do not suppress or detach a rejection to make a test pass.
- For cancellation and overlapping requests, assert the abort/cancel signal
  and the observable result: canceled work must not publish stale data, start
  later processing, or be misreported as an unrelated failure. The PDF preview
  and [protected-media revocation spec](../src/app/features/events/protected-media-revocation.spec.ts)
  are source examples of explicit cancellation and stale-response checks.

These rules apply to Angular's `@angular/build:unit-test` builder and its
Vitest-backed specs. Set up each test through the test framework and Angular
testing APIs; do not assume module isolation alone resets application-level
state, mocks, globals, or pending work.

### Runtime reproducibility and validation

- Use the Node.js version pinned by the linked workflow locally wherever
  practical. Follow the npm version declared by `package.json` for local
  package-manager tooling, and report any effective local/CI runtime difference.
  Install from the committed lockfile with `npm ci`; do not update or bypass
  the lockfile to work around a mismatch.
- Report operating-system and runtime differences when local results differ
  from CI. A local pass on another OS or runtime does not establish equivalent
  behavior. Do not claim Linux confirmation unless the applicable GitHub
  workflow has passed.
- **Mandatory regression sequence:** run the focused affected specs, then
  related coverage, then the full unit suite. Repeat tests according to risk,
  especially for shared state, cancellation, ordering, or concurrency changes.
  Run the full suite for planned local regression acceptance, but do not require
  repeated full-suite runs for every minor change. Run the applicable build and
  static checks as part of the change's validation. A test that was authored or
  inspected but not run is not executed validation.
- Preserve meaningful regression assertions. Do not delete, relax, skip, or
  weaken assertions or error handling merely to make a test pass; correct the
  implementation or test setup that caused the failure.
- **Mandatory final regression acceptance:** the applicable GitHub workflow
  must pass against the candidate commit. Record implementation status,
  focused-spec status, related-coverage status, full-local-suite status, and
  GitHub CI status separately; a pass at one level does not imply a pass at
  another. Do not bypass, skip, or weaken a required check to obtain
  acceptance.

Recommended practice: keep fixtures and test doubles small, name the event
that releases deferred work, and assert both the expected outcome and that
obsolete work had no effect. These practices make failures easier to diagnose
without changing the mandatory acceptance gates.

Before a branch is deployed, GitHub Actions runs the `Frontend validation`
workflow from [`.github/workflows/frontend-validation.yml`](../.github/workflows/frontend-validation.yml).
That workflow is authoritative for triggers, runtime setup, and checks. The
branch-to-Railway mapping is:

| Git branch | Railway frontend service |
| --- | --- |
| `staging` | `elevate-mk-crm` |
| `master` | `elevate-mk-crm-prod` |

Railway watches `staging` for the staging service and `master` for the
production service; Wait for CI is enabled for the Railway deployments.

This GitHub Action does not deploy to Railway, install Playwright browsers, or
run the staging Playwright tests.

## Branch strategy and promotion

Use feature branches for work in progress, `staging` as the release candidate,
and `master` for production-ready code:

```text
feature/* -> PR to staging -> Frontend validation -> squash merge
staging   -> Railway staging -> deployment_status -> Staging E2E
staging   -> PR to master  -> Frontend validation -> merge commit
master    -> Railway production
```

Use Squash merge for feature-to-`staging` pull requests. Use a Merge commit for
`staging`-to-`master` promotion so the already validated staging commit
identities are preserved; squashing that promotion would create new commit
identities and make promoted commits appear again in later promotion requests.

Both `staging` and `master` are protected. They require a pull request, zero
required approvals, resolved conversations, and the `Frontend validation`
check. Force pushes and branch deletion are blocked. `master` also requires an
up-to-date branch before merging. The merge method described above is the
operational convention; this repository does not claim GitHub enforces that
only `staging` may target `master`.

## Post-deployment staging validation

After the Railway staging deployment succeeds, `.github/workflows/staging-e2e.yml`
checks out the exact deployed SHA and runs the four Playwright smoke tests:

```text
Railway staging success -> Staging E2E -> 4 Playwright smoke tests
```

The workflow runs only for the verified Railway environment
`positive-embrace / staging` and targets
`https://elevate-mk-crm-staging.up.railway.app`. It requires the GitHub secrets
`E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`; production deployments are
deliberately excluded. Failed runs retain the `playwright-report` and
`test-results` artifacts in GitHub Actions for five days.

The workflow is intentionally staging-only: production events use
`positive-embrace / production` and are skipped, and the URL guard refuses any
target other than the exact staging URL. The deployed revision is checked out
from `github.event.deployment.sha`, rather than from the current `staging` HEAD.

After merging to `staging`, verify that the Frontend validation push run passes,
Railway waits for CI and deploys successfully, and a `Staging E2E` run appears
from the Railway deployment event (typically shown as created by
`railway-app`). A successful run reports four passing tests. Non-successful or
non-staging deployment events are expected to be skipped.

## Local staging Playwright testing (Git Bash)

Use a dedicated staging-only `CRM_ADMIN` account. Do not run the suite against
production because it creates and archives a synthetic Contact.

```bash
export PLAYWRIGHT_BASE_URL="https://elevate-mk-crm-staging.up.railway.app"
export E2E_ADMIN_EMAIL="YOUR_STAGING_E2E_EMAIL"
export E2E_ADMIN_PASSWORD="YOUR_STAGING_E2E_PASSWORD"

npx playwright install chromium
npx playwright test
```

Useful variants:

```bash
PWDEBUG=1 npx playwright test
npx playwright test --list
npx playwright test e2e/auth-dashboard.smoke.spec.ts
npx playwright test --headed
```

Git Bash uses `export`, rather than PowerShell's `$env:` syntax. These values
apply only to the current Git Bash session unless persisted separately. Always
check `PLAYWRIGHT_BASE_URL` before running.

## Troubleshooting

- Missing `E2E_ADMIN_EMAIL` or `E2E_ADMIN_PASSWORD`: configure the staging
  GitHub Environment or local Git Bash variables.
- Wrong `PLAYWRIGHT_BASE_URL`: set the exact staging URL before running; the CI
  guard rejects other targets.
- Chromium missing locally: run `npx playwright install chromium`.
- A test interrupted after Contact creation: manually archive or remove the
  clearly synthetic E2E record.
- `Staging E2E` skipped: confirm the deployment status is successful and the
  environment is exactly `positive-embrace / staging`.
- Railway waiting for CI: check that the push-side `Frontend validation` run
  for the staging commit has completed successfully.

```text
Build Command: npm run build:railway
Start Command: npm run start:railway
```

`build:railway` requires `API_BASE_URL` and writes it into the compiled
environment configuration before running the production Angular build.
`start:railway` serves `dist/elevate-mk-crm/browser` as a single-page
application and binds to Railway's dynamic `PORT` on `0.0.0.0`.

Set one `API_BASE_URL` variable per Railway environment:

| Frontend environment | `API_BASE_URL` |
| --- | --- |
| Staging | `https://crm-api.staging.elevatemk.org/api/v1` |
| Production | `https://crm-api.elevatemk.org/api/v1` |

The same frontend commit and Railway build/start configuration can be deployed
to both environments; only `API_BASE_URL` changes. The local source environment
file remains configured for local development.

### CRM session and CSRF lifecycle

**Status: Implemented; unit tests, TypeScript check, and production build
Verified as recorded below; staging runtime Unverified.** The
[`AuthService`](../src/app/core/auth/auth.service.ts) restores the session with
`GET /auth/me/`; when a user is restored it then calls `GET /auth/csrf/`. A
startup CSRF bootstrap failure does not discard the restored read session, but
unsafe requests remain unavailable until a later bootstrap succeeds. Login
bootstraps before its POST and again after success. Logout clears user and
staff-access state first, invalidates CSRF state, then bootstraps and sends its
POST. The client remains logged out if that flow fails; server session
invalidation depends on the API receiving and successfully processing logout.

The central HTTP interceptors add `withCredentials: true` for requests whose
origin and path match the configured API base URL. For API `POST`, `PUT`,
`PATCH`, and `DELETE`, the CSRF interceptor uses the current in-memory token or
the readable `csrftoken` cookie. If neither is usable, it calls the CSRF
bootstrap endpoint before dispatch. Concurrent bootstrap callers in the same
authentication context share one in-flight request. An unsuccessful or
malformed bootstrap yields the generic error “Secure request could not be
prepared. Please try again.” and does not dispatch the unsafe request; backend
error detail is not forwarded by this bootstrap path.

The CSRF token is scoped to the `AuthService` instance and guarded by an
authentication-context epoch. Clearing authentication, handling session
expiry, logging out, or switching from an identified account invalidates the
token, readiness flag, and in-flight bootstrap/recovery references. Responses
from older epochs cannot replace the current token. Initialization with no
authenticated user does not bootstrap CSRF.

Only a `403` response whose JSON `detail` starts with `CSRF Failed:` triggers
CSRF recovery. Ordinary permission `403` responses do not. Recovery invalidates
the stale token and concurrent rejections share one refresh. The original
failed request is returned as an error and is never automatically replayed,
because it may have caused a side effect before the rejection was observed.
Callers may retry explicitly after handling the failure; the next request uses
the refreshed token. If refresh fails, the original CSRF error remains the
caller-visible error and no automatic retry occurs.

This is a browser cookie flow. The CRM applies credentials and CSRF bootstrap
only to the configured API origin and API path boundary; requests to other
origins, or lookalike API paths, do not receive these headers or credentials
from these interceptors. When CRM and API are cross-origin, the API environment
must separately allow the exact CRM origin for credentialed CORS, trust that
origin for CSRF, and set compatible session/CSRF cookie attributes. Configure
these on the backend as described above; the CRM does not change backend
settings. Cross-origin deployments still require browser-compatible cookie
policy and HTTPS configuration.

Regression cases are present in
[`auth.service.spec.ts`](../src/app/core/auth/auth.service.spec.ts) and
[`auth-http.interceptors.spec.ts`](../src/app/core/http/auth-http.interceptors.spec.ts).
They cover authenticated session restoration followed by CSRF bootstrap,
bootstrap failure preserving restored read access, in-flight bootstrap
single-flight, unusable tokens and controlled failure, account/logout token
invalidation and stale-response protection, injector isolation, first-party
origin/path matching, no dispatch when bootstrap fails, CSRF-specific rejection
with shared refresh and explicit retry (without request replay), and ordinary
authorization `403` behavior. The specs also cover multipart request handling.
These cases are **Implemented** in the test source.

#### Validation evidence for this stage

The following results were reported on Node.js `22.12.0`, matching the version
pinned by the linked frontend workflow. These are local execution results; they
do not establish GitHub CI acceptance. Focused auth and full-suite counts below
are from reruns after the cold-logout observable correction.

| Check | Result | Status |
| --- | --- | --- |
| Focused auth/interceptor specs | 26/26 passed | **Verified** |
| Related Events media/staff specs | 50/50 passed | **Verified** |
| Full CRM unit suite | 110 files; 818 tests passed | **Verified** |
| `npm run test:config` | 5/5 passed | **Verified** |
| Playwright discovery | 4 tests discovered in 2 files | **Verified** (discovery only) |
| Production build | Succeeded; pre-existing CSS budget warnings are in unchanged CSS files | **Verified** |
| App/spec TypeScript check (`tsc --noEmit`) | Passed | **Verified** |
| Staging runtime / deployed-browser verification | Not performed | **Unverified** |

Adding the central CSRF interceptor to more tests required deterministic,
synthetic CSRF inputs in existing fixtures. HTTP specs now provide a synthetic
`csrftoken`; browser-backed component specs set and clear a synthetic cookie;
People page specs provide the mock auth service's `ensureCsrfToken()` result.
This aligns test setup with the interceptor's actual unsafe-request gate and
does not represent a real credential or live API session. Playwright test
discovery confirms collection only; it does not establish browser execution or
staging behavior. The results above are the available stage evidence; no
staging runtime verification is claimed.

After the frontend domains are known, set the matching values on the backend
Railway environment:

```text
CORS_ALLOWED_ORIGINS=https://<crm-staging-domain>
CSRF_TRUSTED_ORIGINS=https://<crm-staging-domain>
CRM_FRONTEND_URL=https://<crm-staging-domain>
```

Use the production frontend domain in the production backend environment.
Keep the backend API's `ALLOWED_HOSTS` set to its own Railway API hostname;
frontend domains belong in CORS and CSRF configuration. Backend
`DJANGO_DEBUG=False`, `SECURE_SSL_REDIRECT=True`, and the Railway proxy HTTPS
header settings should remain enabled for both environments.

Run `npm run test:config` to validate the generator before deploying.

## Protected media storage origins

Status: **Implemented; protected PDF retrieval in UAT is user-reported working.**
Main's independent browser verification covered mocked signed-storage delivery,
not the user's live S3 bucket; see the evidence and limitations below.
Deploy the additive API access routes before deploying their CRM consumer;
[Events frontend](events-frontend.md#pdf-preview-runtime-investigation-2026-12-02)
records integration and browser evidence. The production build generator accepts
`MEDIA_STORAGE_ORIGINS` as a comma-separated list of **exact HTTPS storage
origins**, without paths, trailing slashes, queries, fragments, credentials or
wildcards. It writes `environment.mediaStorageOrigins`; omitted configuration
defaults to `[]` and must fail closed for signed delivery. Local API streaming
does not need a storage origin. Configure only the verified signer destinations
for each environment, and rebuild when the list changes. This is public origin
configuration, never AWS credentials or signed URLs.

The development environment source contains the verified development bucket
origin; production defaults to an empty list. Build-time validation is
**Implemented** in [`write-environment.mjs`](../scripts/write-environment.mjs).
Final source inspection confirms the loader checks exact origin equality against
`mediaStorageOrigins ?? []`, so missing/empty lists reject signed delivery.
The user's successful UAT reports that the configured storage origin is accepted;
Main has not independently verified that live check. Runtime empty-list rejection
remains unverified. See
[`protected-media.service.ts`](../src/app/core/media/protected-media.service.ts)
and [`api-config.ts`](../src/app/core/http/api-config.ts).

This exact-origin allowlist applies to JavaScript binary media retrieval,
including PDF.js and signed S3 responses. It does not apply to Venue or Space
photograph previews: the approved design uses native `<img>` requests to the
authenticated API `/preview/` endpoints with `crossorigin="use-credentials"`.
The API streams files through Django and supplies `private, no-store` and
`no-referrer` headers. The browser sends the CRM session cookie and renders the
image only when the API allows the exact CRM origin and returns
`Access-Control-Allow-Credentials: true` under its existing credentialed CORS
configuration. This is not a new API contract or an S3 bucket CORS change. See the
[API delivery matrix](../../elevate-mk-api/docs/EVENTS.md#protected-media-delivery-matrix)
and [CRM Events evidence](events-frontend.md#venue-and-space-operational-controls).

**Venue/Space browser evidence supplied for this stage — Verified:** an
isolated synthetic Chrome check confirmed that an allowlisted-origin image
request across localhost ports carried the HttpOnly session cookie and
rendered. An unlisted synthetic origin produced `naturalWidth` 0 and no image
render; its request may still be sent. Authenticated deployment and staging
behavior remain **Unverified**.

**Staging acceptance gate — Unverified:** the CRM is served from
`https://elevate-mk-crm-staging.up.railway.app` and the API from
`https://crm-api.staging.elevatemk.org`; these are cross-site origins. Verify
the exact CRM origin in the API CORS allowlist and confirm that the API session
cookie is sent and the image renders under current third-party-cookie policies
in an authenticated staging browser. No storage-origin or S3 CORS change is
part of this gate.

Keep the two origin lists distinct: `MEDIA_STORAGE_ORIGINS` identifies storage
destinations the CRM may fetch; the bucket's `AllowedOrigins` identifies the
exact CRM browser origin allowed to read responses. The minimal local rule and
JSON example live in
[API deployment](../../elevate-mk-api/docs/DEPLOYMENT.md#events-protected-media-browser-cors).
The durable requirement is the exact browser origin for the deployed CRM and
`GET` only for the current full-binary retrieval. Storage fetches omit browser
credentials and send no Authorization, CSRF, custom, or `Range` headers, so no
`AllowedHeaders` or `ExposeHeaders` are required. Bucket CORS is separate from
the CRM `MEDIA_STORAGE_ORIGINS` allowlist. Preserve all existing bucket CORS
rules when changing the configuration: inspect and retain the complete current
configuration, review the merged result, and keep the original for rollback.
Rollback restores that reviewed original under the same operational controls.

The production CRM browser origin is **Unverified**. Replace the unresolved
`https://<confirmed-crm-origin>` placeholder only after operational confirmation
and review; neither the historical staging Railway URL above nor the
[illustrative authentication topology](../../elevate-mk-api/docs/AUTHENTICATION.md#illustrative-staging-topology)
establishes it. API base URLs are not CRM browser origins.

Actual storage-header evidence confirmed the signing cache override and earlier
responses lacked ACAO. The user subsequently reported that protected PDF browser
retrieval **works now in UAT**. Main did not independently inspect the final
applied bucket configuration; `GetBucketCors` returned `AccessDenied`, so the
exact applied origin/method rule and current bucket rules remain **Unknown /
Unverified**. The production CRM browser origin remains **Unverified**. Main's
full Playwright Chromium run (`channel: 'chromium'`) has
**Verified** local streaming and mocked signed-storage flows for Event and Event
Series, including PDF rendering, page navigation, text selection, zoom increase
from fit, resize/fullscreen alignment, retry with a fresh grant, byte-identical
download, open-in-new-tab Blob navigation, and abort on close. The zoom
source/spec correction is complete. Parent capability-loss abort specs have
passed spec type-checking only and remain unexecuted. Source security review is
complete; automated authorization tests remain unexecuted.
See the [Events evidence record](events-frontend.md#pdf-preview-runtime-investigation-2026-12-02)
for the clean focused API schema check and separate non-clean global schema
result. The focused schema validation and Django check with zero issues are
previously supplied evidence; this documentation update ran no code or tests.

### Phase 4 Railway frontend compatibility note

For the approved Phase 3 Railway staging bucket, the exact allowed storage
origin is `https://stored-barrel-uooear2-pbw.t3.storageapi.dev`. This is
compatible with the CRM's parsed-origin equality check and must be configured
as one exact `MEDIA_STORAGE_ORIGINS` entry when the deployed value is
confirmed. Do not substitute `https://t3.storageapi.dev`, a path, or a
wildcard. The supplied Phase 3 console evidence verifies signed retrieval and
private/no-store headers; authenticated CRM browser retrieval remains a Phase 9
acceptance gate.

### Phase 5D staging remediation (2026-12-29)

Staging `MEDIA_STORAGE_ORIGINS` is now exactly
`https://stored-barrel-uooear2-pbw.t3.storageapi.dev`. The previous legacy AWS
value caused `ProtectedMediaService` to reject the signed URL returned by
`document/access/` before the credential-free storage fetch, explaining a 200
access response with no subsequent PDF request. Exact-origin validation,
private storage, redirect rejection, and the 300-second protected-binary cap
remain unchanged. No wildcard or storage credential was introduced.
