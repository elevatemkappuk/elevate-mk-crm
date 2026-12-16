# Events V1 — Staff CRM frontend

Phase 3H attendee-discovery requirements and the CRM configuration boundary
are documented in [events-phase-3h.md](events-phase-3h.md). The CRM uses
`EVENTS_EDIT` for Event-level configuration and the CRM Admin boundary for
individual visibility restrictions. The API preview and attendee-list
endpoints and the CRM attendee-discovery configuration UI are implemented at
source level.

## Eligibility-impact review (Phase 3F.6)

The Event Participants registration-settings drawer first attempts the ordinary
registration configuration `PATCH`. When the API returns
`eligibility_impact_confirmation_required`, the CRM requests a backend-owned
impact preview from `POST /events/{event_id}/registration/eligibility-impact/preview/`.
The preview displays the proposed policy, affected count, privacy-safe participant
names, registration and ticket statuses, and backend-provided cancellation reasons.

Staff must explicitly confirm in the review drawer before the CRM calls
`POST /events/{event_id}/registration/eligibility-impact/confirm/`. The signed
impact token is held only in component memory and is cleared on dismissal,
success, Event change, or a stale/expired response. The CRM never calculates
eligibility impact or confirms a refreshed preview automatically. Successful
confirmation reloads the authoritative registration configuration and participant
projection and reports the cancellation/notification outcome through the shared
ToastService.

The preview and confirmation actions require the existing `EVENTS_EDIT` and
`EVENTS_PARTICIPATION_READ` capabilities; backend authorization remains
authoritative. Contact details and restricted personal information are not
rendered. Automated frontend tests were added for the workflow but remain
unexecuted under the pre-Phase-9 testing policy; browser/UAT verification is
outstanding.

Status: **Implemented/source-inspected.** Phase 3H.9 manual CRM acceptance
verified the Participation settings workflow, including the compact attendee
discovery section, independent saves, revision-conflict handling, reload
feedback and draft preservation. The focused component specification passed
88/88 tests; application/specification TypeScript checks, the production build
and `git diff --check` also passed. Historical H7 evidence records a
frontend suite result of **885/885** and prior application/specification
TypeScript, production-build and diff checks; that historical evidence is not
Phase 3F acceptance. Phase 3F automated tests were added but not executed in
this stage, and browser/UAT, independent security review and any outstanding
build checks remain Phase 9 gates. No commit or deployment is implied.
The API contract and authorization rules are authoritative in
[the API Events document](../../elevate-mk-api/docs/EVENTS.md). This document
records the CRM client surface and its current integration limits.

## Phase 3F functional acceptance record

The CRM source implements the registration eligibility-impact workflow:
ordinary settings updates that affect existing native registrations are
blocked by the API, the drawer presents a privacy-safe preview, and only an
explicit confirmation applies cancellation, ticket revocation, capacity
release, notification-job creation and audit effects. Stale or expired
previews remain in the drawer with an amber warning; the token and outdated
participant data are discarded, and staff must refresh and explicitly confirm
again. Cancel and Discard changes close without mutation. Existing registration
settings, paired date/time validation, publication validation feedback and
friendly participant source/status labels use the shared CRM presentation
patterns.

Manual verification identified and source corrections addressed the Contact
eligibility-impact bypass, preview digest mismatch, redundant Person Type
reason, status/reason presentation, compact responsive impact list, stale
configuration warning, settings cancel/discard behavior, date/time validation,
publication validation feedback and Community/Staff participant labels. These
are corrected findings, not a blanket manual pass; only explicitly successful
retests are accepted. Automated tests were added but not executed. Phase 9
requires full CRM/API/Community regression suites, browser/UAT, PostgreSQL
concurrency and rollback verification, independent OWASP review, and all
outstanding Angular/TypeScript/system checks. AUTH-001 is an approved Accepted
Risk and is not a Phase 9 remediation item; its privileged-workflow
consequences and unchanged Django Admin boundary remain documented. The CRM
does not modify Django Admin.

## Implemented frontend surface

The committed CRM Events work adds:

- lazy-loaded `/events`, `/events/new`, `/events/:id/edit`, and `/events/:id`
  routes;
- `EventsService` calls for list, detail, create, update, and lifecycle
  transition operations;
- list, write, and detail components using separate TypeScript, HTML, CSS, and
  component-spec files;
- forms for event name, descriptions, start/end time, timezone, format, and
  visibility; the API remains responsible for rich-text sanitization and all
  authorization;
- detail actions for publish/unpublish and archive/restore when the backend
  capability projection permits them, plus loading/error feedback.

The current committed CRM head also provides Events capability codes in the
client allowlist and types, plus service methods for deletion, publication
schedules, event media, series, recurrence preview, and occurrence generation.

The current CRM worktree also provides `/event-series`, `/event-series/new`,
and `/event-series/:id` routes with list, create, preview, and
occurrence-generation pages. These workflows are **Implemented / Unverified**
until final hardening and browser acceptance are complete.

Speaker detail pages now expose an **Events & Series** workspace rather than a
read-only Assignments view. It reuses the existing Speaker assignment API and
mutation contracts to list active and removed Event/Event Series assignments,
assign an existing Speaker from the profile, change roles, remove relationships,
and reinstate eligible removed relationships. Event mutations require
`EVENTS_EDIT`; Event Series mutations require `EVENTS_SERIES_MANAGE`; reads
remain under `EVENTS_READ`. Archived or privacy-restricted Speakers retain
history but cannot receive new assignments or reinstatements. Browser acceptance
and automated test execution remain deferred for final hardening.

The Events directory integration now follows the People and Staff directory
patterns: full-width workspace layout, shared filter controls, server-backed
search/filter/sort/date query parameters, result counts, pagination, shared
status badges, responsive table overflow and keyboard-visible record links.
The implemented CRM query contract is `q`, `status`, `publication_status`,
`format`, `visibility`, `category`/`categories`, `tag`/`tags`, `series`,
`from_date`, `to_date`, `ordering`, `page`, and `page_size` (25, 50 or 100 in
the current client; the API maximum is 100). Category and tag selections are
sent as comma-separated IDs. The API applies OR semantics within each
taxonomy group and AND semantics between category and tag groups. A filtered
request returns the standard paginated envelope; an unfiltered request keeps
the legacy array response.

This is CRM discovery only. It does not expose the Community/Mobile consumer
routes, consumer search, promotional previews or a Next Event projection.

The Create/Edit Event editor now uses a responsive main/sidebar workspace with
shared section cards, date/time, location, venue, taxonomy, visibility and
publication guidance. Cover files are staged in the browser and uploaded only
after the Event save succeeds; partial cover-upload failure preserves the saved
Event and provides a retry path through Media. No rich-text editor dependency
is installed, so the existing sanitized HTML contract remains a documented
limitation rather than introducing an unsafe local editor.

### Event categories and tags

**Status: Implemented in CRM source; browser and runtime validation remain
unverified.** The Create/Edit Event editor loads active categories and tags
through `EventsService.listCategories()` and `EventsService.listTags()`. A
single optional category and zero or more tags are represented as numeric
taxonomy IDs in the form and are submitted with the Event create/update
payload. Existing Event values are restored into the form when editing; the
API remains authoritative for active-row validation, capability enforcement,
and persistence.

Administration exposes separate category and tag directories at
`/administration/event-categories` and `/administration/event-tags`. Each route
is independently visible for `EVENTS_CATEGORY_MANAGE` or
`EVENTS_TAG_MANAGE`, respectively, while the legacy combined
`EVENTS_TAXONOMY_MANAGE` capability remains accepted for deployed-client
compatibility. The directories provide source-backed search, active/inactive
status and alphabetical ordering, association counts from the API impact
projection, create/edit drawers, lifecycle confirmation, and activity drawers.
Management pages request the authorized active and inactive collection view so
inactive rows remain discoverable for reactivation.

The Event and Event Series editors reuse the shared classification control,
including independent capability-gated quick creation and display of existing
inactive assignments. Historical inactive assignments are omitted from an
unrelated Event edit payload; changed assignments are constrained to active
values by the API contract. Event and Event Series directory classification
filters use server-side category/tag groups (OR within a group, AND between
groups) with the existing pagination and authorization behavior.

Event Series creation submits the selected category and tag IDs with the
series payload. The API stores those classifications on the Series and
propagates them to generated occurrences according to the Series service
rules. The current CRM provides Series list/create/detail, recurrence preview
and occurrence-generation workflows; a dedicated future-series-update UI is
not provided, although the API supports the future-update contract.

The detail workflow currently provides:

- a structured Overview, Media, Publication and Activity history workspace;
- compact, snapshot-backed Location summaries on Event and Event Series
  Overview pages, with hierarchy-aware Venue/Space navigation, postal address
  lines and an independently available Google Maps action;
- a compact permission-aware Actions menu and yellow Edit event action;
- separate loading, empty, permission-denied and retry states for protected
  media and audit activity requests;
- the shared `AuditTimelineComponent` for Event and Event Series activity,
  with newest-first date grouping, semantic markers, actor/timestamp
  presentation and safe before/after changes. Domain labels and projection
  rules live in `events-activity-presentation.ts`; the generic timeline does
  not contain Events business or authorization logic;

- publish/unpublish, cancel, postpone, archive, and restore confirmations;
- eligible never-published draft deletion with the API confirmation text;
- publication schedule creation, listing, and cancellation for pending or
  failed schedules, using a client-generated idempotency key;
- event media listing, upload or YouTube/Vimeo reference creation, and removal;
- user-facing media metadata editing for title, caption, alternative text and
  access level; Event and Event Series gallery ordering is now available to
  staff with the media-management capability. Series media remains
  preview-oriented for unrelated management actions.

These client checks only control presentation. The API session and capability
boundary remains authoritative.

Publication schedule loading has an independent loading/error/empty state and
retry action; schedule reads use `EVENTS_READ`, while schedule mutations remain
`EVENTS_PUBLISH`. The shared Events service also exposes the source-aligned
EventSeries media collection contract. A local live-server probe still showed
the pre-refresh `POST`-only Allow header for event media and schedules, so the
dev server must be reloaded before browser UAT can validate the source GET
contracts.

The Publication tab is presented as separate Publication status, Schedule
publication, and Scheduled actions sections. It retains the canonical
publish/unpublish and scheduling handlers, displays visibility and first
publication metadata where available, and provides human-readable schedule
labels and status badges.

People, Staff Management and Privacy Administration already use the shared
audit timeline presentation. Events now uses the same component. Privacy
governance detail remains a separate governed review workflow because it
contains proposal-specific navigation, filtering and approval actions rather
than a compatible read-only activity projection. No backend audit contract or
permission boundary was changed.

## Current integration state

The frontend uses the existing Django CRM session and CSRF-enabled HTTP client.
`StaffAccessService.hasCapability()` controls navigation and action visibility
only; it is not a security boundary. The API must enforce `EVENTS_*` capability
checks on every request.

The API source includes the Events capability codes in
`CRM_EFFECTIVE_ACCESS_DISCLOSURE_ALLOWLIST`, matching the CRM capability
types. Runtime projection authorization coverage remains an API responsibility.

### Capability compatibility

**Implemented / source-inspected; runtime API compatibility remains
unverified.** The final supplied CRM suite passed 795/795. The CRM now recognizes the nine additive API capability
codes introduced by API commit `21775c2`:

- venue operations read/manage;
- venue contact read/manage;
- restricted location read/manage;
- location snapshot refresh;
- venue archive/restore.

The existing strict projection validation remains fail-closed: unknown,
duplicate, malformed, or extra capability response data is still rejected.
Missing new capabilities do not imply access, and no frontend default grants
any capability. Existing Events navigation and action guards remain unchanged.
Django/API authorization remains authoritative.

Deployment compatibility requires CRM support for these codes before the API
begins returning them to deployed clients. Existing API responses without the
codes remain supported, and no API, Community, or Mobile files were modified.

For rolling deployment, deploy the CRM capability-registry/parser compatibility
before enabling API disclosure of the independent category/tag codes. Keep the
legacy combined capability accepted until all supported CRM clients have the
independent-code registry. This is a deployment-order requirement, not a client
side authorization boundary.

The CRM catalogue workspace consumes the two disclosed capability codes
independently. Missing codes confer no access; unknown, duplicate, malformed or
extra response data remains rejected. Catalogue routes are guarded directly by
the relevant capability and do not require a CRM Administrator role.

Event taxonomy compatibility is now aligned: the CRM strict capability registry
types and accepts independent `EVENTS_CATEGORY_MANAGE` and
`EVENTS_TAG_MANAGE` grants, while retaining `EVENTS_TAXONOMY_MANAGE` for older
projections. Missing capabilities never imply access, and each Administration
route checks its own capability family.

### Venue configuration catalogues

**Implemented / source-inspected; browser UAT remains unverified.** The final
supplied CRM suite passed 795/795. Administration catalogue routes provide Facilities, Facility
categories, Layout types and a combined catalogue activity view. Facilities and
categories require `EVENTS_FACILITY_CATALOGUE_MANAGE` for management and the
backend accepts either `EVENTS_VENUE_OPERATIONS_READ` or the facility catalogue
management capability for catalogue reads. Layout types use the analogous
`EVENTS_VENUE_OPERATIONS_READ` or `EVENTS_LAYOUT_CATALOGUE_MANAGE` read rule;
the combined initialization activity
requires both catalogue capabilities. The API list responses are unpaginated
and the CRM sends only supported
`q`, `active` and facility `category` filters.

Create and edit drawers use explicit writable payloads. Facility categories are
submitted as public UUIDs, nullable category clearing is preserved, and an
existing inactive category remains selectable during unrelated facility edits.
Lifecycle actions obtain a fresh impact projection, display only backend-provided
counts, require a reason and explicit confirmation, and send the returned
`impact_token` with `expected_updated_at`. Failed mutations retain the drawer
state; authoritative lists are refreshed after success. Catalogue entries are
never permanently deleted.

Categories and layout types support complete-list drag ordering and refresh the
authoritative order after success. Layout illustrations are local presentation
only and map backend `icon_identifier` values (`theatre`, `classroom`,
`banquet`, `cabaret`, `boardroom`, `u_shape`, `hollow_square`,
`standing_reception`, and `exhibition`) with a neutral fallback. They do not
infer capacity or define catalogue data.

Catalogue activity uses the shared audit timeline and redacts impact tokens and
internal audit metadata. Individual category, facility and layout activity is
available from each directory row; the combined `EventsCatalogue` initialization
projection is requested only when both catalogue capabilities are present.
Permission loss clears catalogue rows, category options, activity, open drawers
and confirmations; API authorization remains authoritative and late responses
are ignored by capability checks.

### Venue and Space operational controls

**Implemented / source-inspected; browser UAT remains unverified.** The final
supplied CRM suite passed 795/795. `VenueOperationsEditorComponent` is shared by Venue and Space
detail workflows. It provides authorized controls for custom layouts and
positive capacities, facility-definition create/edit/deactivate/reactivate,
Venue and Space facility assignment and notes, indicative hire rates with
independent charging basis, amount, currency, unit and conditions, protected
photograph metadata/cover/lifecycle management, and Venue contacts with role,
email, telephone, notes and primary designation. Space contacts are not
exposed because contacts belong to the parent Venue.

The editor uses the existing `VenueService` nested routes for Venue and Space
operations, `ConfirmationDialogComponent` for destructive state changes, and
runtime capability and lifecycle checks immediately before mutation dispatch.
The approved photograph preview design is a native `<img>` whose source is the
authenticated Venue or Space `/preview/` endpoint; this route is separate from
the JavaScript binary retrieval used for Event/Event Series document previews.
Active definitions are
the only assignable definitions; inactive records remain visible for authorized
maintenance. Backend validation remains authoritative for capacity, currency,
primary-contact conflicts, ownership and lifecycle integrity.

Photograph controls use the API's multipart upload and partial-update contracts
for separate cover/gallery upload, replacement, caption/alternative-text
editing, cover removal, soft removal and atomic gallery reorder. Active
photographs remain the default; `Show removed photographs` requests
`status=all`, labels inactive rows, excludes them from previews and ordering,
and permits authorized reactivation. Replacement files are supplied when the
stored object was cleaned up. The API's `status=active|inactive|all` filter is
owner-scoped and preserves safe metadata projection; binary access remains
active-photo and read-capability protected.

The Capacity & facilities tab is shared by Venue and Space workspaces. Layouts
are selected from the backend LayoutType catalogue and store capacity
separately; facilities are selected from the categorized FacilityDefinition
catalogue. Active assignments are excluded from new selection, while removed
assignments can be restored by authorized staff. Multi-selection uses the
backend impact projection and atomic bulk-assignment contract, requiring a
reason, explicit confirmation and the returned impact token. Individual
assignment notes remain editable, and removal is soft rather than destructive.

Catalogue creation from an assignment drawer is available only to the relevant
catalogue capability, preserves the current selection, and never assigns the
new entry automatically. Catalogue administration is centralized at the
Administration links; the operational tab does not embed a second catalogue
management interface. Permission loss closes protected drawers and
confirmations and clears operational state; venue and space lifecycle guards
remain enforced immediately before every write.

The current worktree includes the Events list, write, detail, and Event Series
screens. Final supplied frontend validation passed 795/795; browser UAT remains
deferred.

### Event and Event Series Overview presentation

The detail Overview workspaces use responsive two-column layouts with dedicated
Date and time, Location, Description, Cover image and Classification sections.
Location values are read from the server-managed snapshot for historical
display; persisted Venue and Space identifiers remain the only basis for
navigation. The API-owned navigation and freshness endpoints are read
independently, so a metadata failure does not hide the primary Overview.
Freshness warnings do not refresh or mutate snapshots. Event and Event Series
protected cover previews continue to use the existing binary media access flow
and capability checks.

## Security behavior

Venue and Space photograph previews use native browser image requests to the
authenticated API `/preview/` endpoint with
`crossorigin="use-credentials"`. The API source returns the image inline with
`Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`; the
browser sends the CRM session cookie. The browser renders the response only
when the exact CRM origin is allowed by existing API credentialed CORS and the
response includes `Access-Control-Allow-Credentials: true`. This is not a new
API contract. It does not use S3 bucket CORS or the CRM storage-origin allowlist.
API authorization remains authoritative. The preview requires the active photo
to belong to the requested Venue or Space and the caller to hold the required
read capabilities. An active photo under an archived Venue or Space is still
previewable when ownership and capability checks pass; parent archive state is
not a preview denial condition.

**Browser evidence supplied for this stage — Verified:** an isolated synthetic
Chrome check confirmed that an `<img crossorigin="use-credentials">` request
from the exact allowlisted CRM localhost origin to the API on a different port
carried the HttpOnly session cookie and rendered. From an unlisted synthetic
origin, Chrome reported `naturalWidth` 0 and blocked rendering; the request may
still be sent. This does not verify authenticated deployment or staging. Those
environments remain **Unverified**. **CRM source implementation —
Verified by inspection:** Venue detail, Space detail, and the shared Venue/Space
operations editor bind active-photo `<img>` elements directly to their
authenticated `/preview/` endpoint URLs. Failure and retry state is handled in
the components without replacing the image request with a JavaScript binary
fetch. This source evidence does not establish authenticated deployment or
staging behavior.

The exact HTTPS `MEDIA_STORAGE_ORIGINS` allowlist remains required for the
separate JavaScript binary media flow, including PDF.js and signed S3 retrieval.
It does not govern native Venue/Space `<img>` previews; API credentialed CORS
does. On capability loss, the CRM clears protected Venue/Space data; the API
checks authorization on each image request. Already rendered browser pixels
cannot be recalled by the server. Deployment cookie behavior remains
unverified outside the isolated synthetic check.

**Staging acceptance gate — Unverified:** the CRM staging site is
`https://elevate-mk-crm-staging.up.railway.app` and its API is
`https://crm-api.staging.elevatemk.org`, which are cross-site. Confirm the exact
CRM origin is allowed by the staging API's credentialed CORS configuration and
verify the HttpOnly API session cookie is sent under current third-party-cookie
policies with an authenticated staging browser run. Until then, staging image
rendering is not accepted as verified.

Venue and Space write payloads are constructed from explicitly authorized
fields. Operational, contact and restricted-location values are cleared from
draft state when their read capability is revoked. Archived Venues, Spaces and
Events are read-only in the CRM except for explicitly authorized restoration;
inactive records remain maintainable subject to current capabilities.

### Event and Event Series activity history (2026-12-03)

**Implemented / source-inspected; automated tests not executed.** Event activity
is loaded when its tab is opened and invalidated after successful media add,
edit, reorder, and removal. Event Series now has a dedicated Activity history
tab using the additive `/event-series/{id}/activity/` API contract; it displays
Series and Series-owned media history only, not generated-occurrence history.
Opening a stale tab fetches fresh rows without a full-page reload. Request
versions and capability-state checks prevent late activity responses from
repopulating state after access loss.

The Events adapter maps audited media operations to human-readable labels,
semantic shared-timeline icons/colours, safe target names/types and approved
field deltas. It uses only fields in the API projection; missing legacy media
snapshots are not reconstructed from current state. The generic shared timeline
and People Audit History presentation are unchanged. Media preview, playback,
and download are not shown as operational activity.

Focused specs cover Event/Series mapping, lazy loading, media removal refresh,
and authorization-sensitive screen behavior. They are **implemented but not
executed**. Browser UAT for historical records and newly generated media events
remains required during final hardening.

Access-control checklist: **Implemented** — least-privilege UI visibility and
backend-authoritative session capability enforcement are preserved; each API
read rechecks access and parent ownership; late responses are invalidated on
access loss; the adapter renders only fields explicitly projected by the API.
No frontend bypass, superuser exception, or privileged mutation is introduced.
**Unverified** — executed functional authorization/revocation regression and
runtime confirmation remain deferred to final hardening. **Not applicable** —
the CRM presentation does not authorize or persist audit operations; privileged
operation audit is owned by the API/Admin service layer. Source: Event/Series
detail components, `events-activity-presentation.ts`, and the API
[`EVENTS.md`](../../elevate-mk-api/docs/EVENTS.md#media-audit-activity-projection-2026-12-03).

Historical validation on 2026-12-03: application and spec TypeScript checks
passed and the Angular production build completed (existing component stylesheet
budget warnings remained). Frontend automated specs were not executed. This
evidence predates the current CRM HEAD `fb8a383` and is not current H1-H4 build
acceptance evidence.

The earlier supplied validation reported TypeScript success but an Angular build
blocked by `spawn EPERM`; the prior CRM full run covered **98/107 files and
761/777 tests**. Final supplied validation supersedes that result with
**795/795 tests**, passing TypeScript, Angular build and diff checks. Existing CSS
budget warnings remain. Browser/runtime authorization, operational migration and
deployment verification are not established by these checks.

Earlier section-specific statements that specs were unexecuted or that the
Angular build was blocked refer to superseded validation snapshots.

## Scope limits

The current CRM reference does not currently provide a workflow for:

- series editing or excluded-occurrence management; the current committed source
  adds series creation, preview, and occurrence-generation pages, but those
  pages remain unverified and unaccepted;
- full Event Series editing, excluded-occurrence management, or a dedicated
  future-series update UI; the current worktree provides series list,
  creation, detail, recurrence preview and bounded occurrence generation;
- consumer media delivery; protected staff preview uses the API access contract
  described below and does not create a public/consumer delivery workflow;
- online-access administration beyond the capability-aware event form;
- consumer/public event views, Community/Mobile integration, registration,
  ticketing, attendance, or payments.

Direct API calls remain subject to the API’s session and capability boundary.
Client-side hiding must not be documented or relied upon as authorization.

### Media gallery ordering

**Implemented / source-inspected; validation Unverified.** Event and Event
Series gallery cards expose earlier/later controls when the effective
`EVENTS_MEDIA_MANAGE` capability permits media management. Series ordering is
also limited to an active series. The series capability gate is used only for
the reorder controls; it does not expose add, edit, or remove actions.
Resource items have no reorder control.

The client sorts gallery neighbors by `display_order` and then item ID, which
deterministically handles legacy rows with equal order values. It sends the
target zero-based insertion position in the existing media `PATCH` request,
serializes reorder requests so another move cannot start while one is pending,
and updates local positions only after the request succeeds. Success produces a
confirmation toast. On failure, the last confirmed order is retained and an
error toast is shown. The client filters neighbors to gallery items so covers
and resources are not included. The authoritative request semantics and
backend authorization are documented in the [API Events media ordering
contract](../../elevate-mk-api/docs/EVENTS.md#media-gallery-ordering).

Component specs cover the ordering cases in source, and the final supplied CRM
suite passed 795/795. Browser UAT, including final interaction and failure-path
acceptance, is outstanding and remains a blocker to frontend validation.

## Verification and review evidence

- Source review covered `src/app/core/events/`, `src/app/features/events/`,
  `src/app/app.routes.ts`, the CRM shell, and staff-access projection code.
- Historical CRM Events implementation baseline is commit `3882104`, including
  the earlier Events commits `e156bbb` and `b39cb3f`.
- Last committed CRM source reference is commit `fb8a383`; the current working
  tree contains additional frontend and test-source changes beyond that commit.
  The historical polish-stage results and earlier partial-run/build-blocker are
  retained as historical evidence only. Final supplied TypeScript, Angular build
  and diff checks passed; the CRM suite passed 795/795, with existing CSS budget
  warnings. Browser/runtime authorization, migration application and deployment
  remain unverified.
- The final CRM suite passed 795/795. No browser UAT or independent
  Frontend/QA/OWASP sign-off is available in the reviewed workspace evidence.

Cross-repository H1-H4 acceptance retains the supplied clean API/CRM validation
result but remains dependent on operational migration verification, live-server
refresh before browser UAT, runtime authorization, and final
capability-projection verification. Outstanding product follow-ups include
full Event Series editing and future-update UI, consumer media delivery, and
public/Community/Mobile workflows.

## PDF preview runtime investigation (2026-12-02)

**Verified with synthetic browser data:** the shared document viewer loads the
locally bundled PDF.js 6.5.438 worker (`200 text/javascript`) and parses a valid
two-page PDF supplied through the Event binary loader (`200 application/pdf`).
The first-render defect was reproduced: the conditional template had not created
the canvas when `renderCurrentPage()` ran, leaving a blank default 300×150 canvas.
Keeping the render targets mounted corrects this lifecycle issue. Main and
independent QA exercised `scripts/pdf-media-delivery-browser-check.cjs` against the
running CRM with intercepted synthetic API responses. First page, next/previous,
zoom, close/reopen, failure/retry, and Event Series rendered painted PDF pixels.
This evidence does not establish real authentication or storage-CORS correctness.
The existing sidebar SVG parsing error was observed separately.

**Historical delivery blocker; real browser fix Unverified:** stakeholder browser
evidence shows the protected Event PDF request redirecting from the API to S3
with `Origin: null`, alongside a
reported CORS failure. The bytes are blocked before reaching PDF.js. The API's
unauthenticated error responses allow the exact localhost CRM origin and
credentials; management-command settings report S3 enabled. Neither check proves
the protected storage response has valid CORS headers. Raw cookies, signed URLs,
document contents and personal information are excluded from this record.

**Approved / Implemented in the working tree; browser acceptance pending:**
Event and Event Series binary loaders now request the
additive JSON `/access/` route before reading bytes. The
[API Events contract](../../elevate-mk-api/docs/EVENTS.md#protected-staff-media-access-2026-12-02)
owns response fields, errors, authorization, audit and residual URL lifetime;
the previous proposed-only status is **Superseded**. Existing `/preview/`
URLs remain for image/video/open/download compatibility. Both API access and
preview now use the shared signer, capped at 300 seconds or a shorter configured
lifetime, with `ResponseCacheControl=private, no-store`. The earlier 900-second
preview description is **Superseded**; previously issued URLs retain their
original expiry.

`EventsService` delegates to `ProtectedMediaService`. API JSON requests use the
existing session-enabled HTTP client; local streams use native `fetch` with
`credentials: 'include'` only after matching the expected API parent/media URL.
Root-relative stream URLs resolve against the API origin. Signed requests use native
`fetch` outside API interceptors, with `credentials: 'omit'`,
`referrerPolicy: 'no-referrer'`, `cache: 'no-store'` and `redirect: 'error'`.
No API cookies, Authorization or CSRF headers are copied. The full binary becomes
an `ArrayBuffer`; no range request is made. Each binary retry/reopen obtains fresh
access, without persistent signed URL caching. Aborts cancel active retrieval;
close-during-load is now verified with synthetic browser responses as described
below. Live authorization/revocation and broader late-response scenarios remain
unverified.

### Speaker directory

**Status: Implemented / Unverified; automated frontend tests remain deferred
for final hardening.** The CRM provides the lazy-loaded `/speakers` route within
Events, guarded by `EVENTS_READ`. The directory uses the backend Speaker list
contract for search, lifecycle/privacy, industry/expertise, Event/Event Series
assignment filters, ordering and pagination; query state is URL-backed.
Photographs use the Phase 4 authenticated API preview route with native
`use-credentials` rendering, initials fallback and retry state. `EVENTS_CREATE`
gates the reusable creation drawer, which submits approved create fields and
requires explicit confirmation after a backend duplicate-review response.
Speaker detail/edit, media mutation, privacy, audit and assignment management
UI remain outside this phase.

### Speaker detail workspace

**Status: Implemented / Unverified; automated frontend tests remain deferred
for final hardening.** The CRM now provides `/speakers/:id` with Overview,
Assignments and History sections, capability-aware profile editing, dedicated
photograph upload/replacement/removal, archive/restore, privacy restriction
commands and protected privacy activity presentation. Profile edits use a
change-aware explicit PATCH with the current Speaker revision; photograph,
lifecycle and privacy operations remain dedicated revision-protected commands.
Persisted photographs continue to use authenticated native API previews and
temporary local previews are revoked when replaced or destroyed. Event and
Event Series assignment mutation remains deferred to Phase 7.

**Approved / Implemented deployment boundary; runtime Unverified:** exact HTTPS storage
origins are configured using `environment.mediaStorageOrigins` and the build
variable `MEDIA_STORAGE_ORIGINS`, defaulting to `[]` in production. A verified
development bucket origin is configured separately. Build validation is present;
final source inspection confirms the loader checks exact origin equality against
`mediaStorageOrigins ?? []`, denying signed delivery when empty or absent. See
[deployment configuration](DEPLOYMENT.md#protected-media-storage-origins).

**Verified storage headers, supplied by Main:** actual signed GET returned
`200 application/pdf`, `Accept-Ranges: bytes`, and no ACAO for localhost/null
origins. Historical pre-change signing had no `Cache-Control`; the shared
`ResponseCacheControl=private, no-store` parameter was verified against actual
storage headers, still without ACAO. No document bodies were read or secret URLs
retained. `GetBucketCors` was denied; existing rules are unknown. The architect
confirmed the minimal localhost GET rule; the
[API deployment procedure and exact JSON](../../elevate-mk-api/docs/DEPLOYMENT.md#events-protected-media-browser-cors)
remain **Proposed / not applied**, requiring separate operational approval and
preservation of existing rules. The production CRM browser origin is unconfirmed.

**Diagnostics:** development builds emit only the viewer phase, allowlisted
exception name and numeric HTTP status. They omit raw exceptions, messages,
response payloads and URLs. To diagnose a real failure, collect that entry and the
browser's redacted CORS error plus request status/content type and CORS response
headers. The production build suppresses the development diagnostic.

**Verified with synthetic browser data, final evidence supplied by Main:** a
full Playwright Chromium run (`channel: 'chromium'`) passed local API-stream and
mocked signed-storage scenarios for Event and Event Series: PDF page rendering,
text selection, page navigation, zoom increase from fit, resize/fullscreen
alignment, retry with a fresh grant, byte-identical download, open-in-new-tab
Blob navigation, and abort on close. Source of the repeatable scenarios:
[`pdf-media-delivery-browser-check.cjs`](../scripts/pdf-media-delivery-browser-check.cjs).
These checks exercise synthetic responses, not actual S3 delivery.
Actual S3 browser delivery remains **Blocked by missing
`Access-Control-Allow-Origin`**. `GetBucketCors` returned `AccessDenied`, so
existing bucket CORS rules are **Unknown / Unverified**; no storage configuration
was changed. The bucket rule remains **Proposed / not applied**.

**Zoom correction — Implemented / Verified with synthetic browser data:** leaving
fit-width mode now increments/decrements from the last rendered viewport scale,
rather than the stored manual zoom value. Previously, pressing Zoom in could
shrink a fitted page whose rendered scale exceeded that stored value. The
canvas and selectable text use the same viewport scale; the browser harness
asserts that Zoom in increases rendered width. Source and regression assertion:
[`document-preview.component.ts`](../src/app/shared/ui/document-preview.component.ts)
and [`document-preview.component.spec.ts`](../src/app/shared/ui/document-preview.component.spec.ts).

**Open in new tab — Verified with synthetic browser data:** the Chromium run
verified Blob navigation using freshly retrieved bytes. Component specs also
cover reservation of the tab, clearing its opener and Blob URL navigation; see
[`media-preview-dialog.component.spec.ts`](../src/app/features/events/media-preview-dialog.component.spec.ts).

Parent capability-loss handling clears protected Event/Event Series state and
aborts in-flight media retrieval. The regression specs were added and spec
type-checking passed, but the specs remain **Unexecuted**. Source security review
is complete; automated authorization tests remain unexecuted. Full automated
frontend suites remain deferred. Browser evidence does not establish actual
browser-to-S3 CORS success. No code or test execution was performed for this
documentation update.

Backend reports 31 new media-access specs **Implemented / not executed** and a
Django check with **0 issues**. Main's focused access-route schema script exited
`0` with **no warnings or errors**, confirming both routes' session security,
declared responses and exact projection. The separate repository-wide schema
command exited `0` with **244 warnings (188 unique) and 189 errors (42 unique)**;
it is not a clean global validation result. A separate API evidence record
reports **245 warnings and 185 graceful-fallback errors** for another historical
run; these counts are not directly comparable and neither is current H1-H4
schema evidence. See the
[API evidence record](../../elevate-mk-api/docs/EVENTS.md#protected-staff-media-access-2026-12-02)
for authoritative backend validation scope and sources.

Access-control acceptance for this investigation: least privilege, deny by
default, backend authority, parent-resource scope, horizontal/vertical enforcement
and permission-aware exposure remain **Implemented/source-inspected**, with live
authorization **Unverified**; see the existing checks in
[`events/views.py`](../../elevate-mk-api/events/views.py). Revocation, failure
logging validation and functional authorization regression execution are
**Unverified**. Source security review is complete; this does not verify live
authorization or replace the unexecuted regression checks. Failure logging is
present in the new API source. **Approved / Implemented:** these media reads require active CRM-role
admission and ordinary effective `EVENTS_READ`, including restrictions, even for
Django superusers. The API media helper intentionally suppresses the superuser
flag during capability evaluation. The Events override is limited to Django
Admin; no CRM superuser bypass is introduced. Privileged-operation auditing is
**Not applicable to this additive read endpoint**, which introduces no privileged
operation or override; generic audited systems remain unchanged. See the
API contract for source evidence. Synthetic responses cannot verify live
authorization. Main coordinates independent QA/OWASP review before acceptance.

Source evidence: [`events.service.ts`](../src/app/core/events/events.service.ts),
[`protected-media.service.ts`](../src/app/core/media/protected-media.service.ts),
[`protected-media.types.ts`](../src/app/core/media/protected-media.types.ts),
[`document-preview.component.ts`](../src/app/shared/ui/document-preview.component.ts),
[`write-environment.mjs`](../scripts/write-environment.mjs), and
[`environment.development.ts`](../src/environments/environment.development.ts).

## Speaker Management V1 Phase 7 — Event assignment workspace

The Event and Event Series detail workspaces expose a shared Speaker assignment
surface. It uses the backend assignment routes for existing Speaker assignment,
role changes, soft removal, and reinstatement, preserving server-authoritative
role ordering and mandatory assignment revisions. Existing Speaker search is
restricted to active, unrestricted directory results; previously removed
assignments are surfaced for explicit reinstatement.

Inline Speaker creation reuses the existing Speaker form and submits the
backend's atomic assignment payload, including duplicate-review confirmation.
Speaker photos use the authenticated native preview route, and links open the
central Speaker profile. Event mutations require `EVENTS_EDIT`; Event Series
mutations require `EVENTS_SERIES_MANAGE`; inline creation additionally requires
`EVENTS_CREATE`. Capability loss is handled by the shared workspace and the API
remains authoritative for authorization, privacy and revision conflicts.

Phase 7 CRM regression coverage is implemented but not executed, consistent
with the deferred test-execution policy. Angular build and specification
TypeScript compilation pass; existing CSS budget warnings remain unrelated.

## Current Event location contract

Event and Event Series create/edit workflows use the shared
`EventLocationEditorComponent` as the single location presentation and state
owner. It presents In person or Online, then either an existing Venue (with an
optional Venue-owned Space) or a one-off structured location. Venue selection
loads eligible non-archived Spaces from the existing Venue API, and the
existing Venue drawer can be opened inline; a successful creation refreshes the
selector and selects the new Venue. The editor displays country names through
the shared country selector, defaults new one-off locations to GB, clears
incompatible physical or online fields when the format changes, and keeps
additional location details collapsible.

The legacy Event location card is not an active presentation path. Its values
remain mapped only for compatibility with the existing form payload while the
shared editor emits the authoritative format, source, Venue, Space, structured
details and online values.

The CRM event contract represents `ONLINE`, `REUSABLE_VENUE`,
`ONE_OFF_STRUCTURED`, and `LEGACY_UNSTRUCTURED` sources, optional `venue_space`,
structured `location_details`, and the server-managed `venue_snapshot`.
`EventsService` exposes navigation, freshness, controlled preview/apply refresh,
bulk refresh, future-series updates, and series recovery methods against the
existing API routes. Clients must not submit `venue_snapshot`; the API captures
and projects snapshots according to capability and privacy rules. Publication
and recurrence eligibility remain backend decisions.

For `REUSABLE_VENUE`, the editor submits the selected Venue and optional Space
as the authoritative assignment. An empty location-details object is omitted
from the write payload, so unrelated edits do not erase existing server-managed
snapshot or override data; explicit controlled display/instruction overrides
remain subject to the API contract and capability rules. Existing restricted
arrival instructions are preserved by the API when omitted by a caller without
restricted-location manage capability; an authorized restricted-location manager
may explicitly replace or clear that field. `ONE_OFF_STRUCTURED`
locations submit their structured details, while Online locations clear physical
assignments. This is source-inspected and covered by the final CRM suite, but
browser/runtime authorization and operational deployment verification remain
unverified.

## Postponement and rescheduling

The Event detail workspace uses the shared confirmation dialog for postponement
with a mandatory staff reason. A postponed Event retains its original schedule
for history, displays an independent Postponed lifecycle indicator and exposes
Reschedule event only when both `EVENTS_EDIT` and `EVENTS_CANCEL` are available.
Rescheduling reuses the Event write drawer scheduling controls in a focused mode
for replacement start, end, timezone and reason, then refreshes the detail
workspace and activity history. Publication state remains independent of the
lifecycle display; no client-side completion or publication transition is
inferred from dates.

## Sponsor Management Phase 6 CRM workflows

Sponsor arrangement, agreement-document and historical-recognition screens use
the shared Sponsor service contracts. Agreement documents are private CRM
resources: preview and download use protected media routes, replacement and
metadata updates submit current document and arrangement revisions, and
archived arrangements or insufficient capabilities do not expose mutation
controls. Revision conflicts are presented as controlled toast errors.

Event and Event Series sponsorship panels require `EVENTS_READ` for contextual
reads and use the backend's deduplicated sponsor projection, arrangement
provenance, inheritance exclusion and recognition suppression state. Suppression
changes recognition eligibility only; it does not remove the underlying
commercial relationship or independently authorized direct recognition.

Historical recognition correction is an explicit `CRM_ADMIN` workflow. The form
submits only backend-supported correction fields, a current revision and a
written justification; preserved historical facts are not replaced with current
Sponsor information when evidence is unavailable. Capability loss clears
contextual and historical protected state and late responses cannot repopulate
it. Browser/UAT authorization and protected-media checks remain deployment
verification responsibilities.

Historical recognition actions are driven by the backend `available_actions`
projection. Retrospective authorisation handles Private and Withdrawn records;
dedicated withdrawal handles Private and Authorised records; Admin correction
only changes Authorised or Withdrawn records back to Private. The CRM hides
actions not present in that projection and keeps reasons, revisions and audit
feedback in the shared submission lifecycle.

Phase 2.2 adds backend consumer-content governance fields and a positive Speaker
consumer-visibility approval contract. The current Phase 2.3 CRM worktree also
contains source for existing-Event governance controls; the API remains
authoritative for the dedicated `EVENTS_CONSUMER_CONTENT_MANAGE` capability,
validation, asset ownership, optimistic revision handling and audit behavior.

## Phase 2.3 discovery and governance status

**CRM discovery and governance UI: Implemented / source-inspected in the
current worktree. Consumer discovery: Source-inspected in the current API
worktree, but not consumed by CRM.** The Events directory provides the
server-backed query and pagination
behavior described above, with capability and access-loss handling in the
current CRM source. Existing-Event edit forms expose the promotion-enabled
flag, a separate 500-character promotional summary and an approved cover-media
ID when `EVENTS_CONSUMER_CONTENT_MANAGE` is present. Speaker detail exposes
consumer-visibility approval/withdrawal with the capability and archived/
privacy guards. These controls are subject to API validation, asset ownership,
optimistic revision handling and audit; the Media workspace remains the owner
of cover assets.

The CRM has no Next Event homepage projection. Its `start_at` ordering is an
ordinary directory sort, not the API's request-time Next Event derivation. The
consumer API now has source-inspected discovery and a Next Event endpoint, but
Community/Mobile integration remains outside the implemented CRM surface.
Browser/runtime and automated-test verification of the current worktree changes
remain unverified.

## Phase 3E staff participation workspace

The Event detail workspace now exposes a Participants tab through the existing
query-tab navigation. The Participants workspace opens a single scrollable
Participation settings drawer. A compact Community attendee visibility section
appears directly below Registration status. Registration and attendee discovery
keep independent drafts, revisions and API requests while sharing one footer;
only changed settings are submitted, successful partial saves are retained, and
the drawer remains open when another save fails. It consumes the capability-gated
staff participation API,
shows Total Going separately from occupied capacity, and renders opaque ticket
references with effective validity only. Registration settings, Person search,
staff registration, rejoin, cancellation, reconfirmation, resend, replacement,
and justification-gated actions reuse the existing Events service and shared CRM
state, status, section, and navigation components.

Phase 3E.2 completes the source-level Staff CRM workflow: supported eligibility
policies are editable independently of Event visibility; restriction overrides
have a dedicated capability-gated, confirmed and justified API action; and
Contact creation returns to the originating registration context without
auto-registering the new Person. Event and Person workspaces share the
read-only ticket-history presentation and never expose credential material.
These flows remain subject to backend authorization and Phase 3G runtime and
browser verification.

The Ticket History drawer also renders the additive `notification_history`
projection returned with each participation. It shows the notification kind,
persisted status, creation time, provider-acceptance time when present, safe
ticket reference and retry/failure explanation. `SENT` is deliberately labelled
**Provider accepted**; it never means inbox delivery, receipt or reading.
Unknown statuses use the neutral **Status unavailable** label. Empty history is
shown as an informational state, and the section is read-only: it does not add
resend, retry, cancellation or notification administration actions. Backend
`EVENTS_PARTICIPATION_READ` authorization remains authoritative and the
projection excludes recipient addresses, payloads, template parameters,
provider responses and credential material.

Person profiles expose an Events tab backed by the same Person-centric
participation contract. CRM capability codes include all five approved Events
participation capabilities. Native registration and notification delivery remain
production-disabled. Automated tests remain unexecuted; TypeScript compilation
has been checked. Angular bundling and the CRM unit suite completed through the
approved local execution path: **1,184/1,184 tests passed**, with existing CSS
budget warnings. The restricted-environment `spawn EPERM` was environmental.

## Step 28D operational notes

The Events notification history remains a bounded, permission-aware projection;
the API may report that older entries were truncated. `SENT` continues to mean
provider acceptance only. A resend confirmation warns that a prior uncertain
delivery can result in more than one message; the backend cooldown and
authorization rules remain authoritative. Event delivery is normally disabled,
and targeted processing must be performed only as an explicitly approved,
single-job operation after worker and recipient verification.
