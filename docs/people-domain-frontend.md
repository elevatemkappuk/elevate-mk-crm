# People Domain: CRM Implementation Guide

Last updated: 2026-09-02

## Scope

Increment 3 shared error handling status: **Implemented / runtime unverified**.
Person create, member/contact creation and edit workflows now use the shared
API validation parser and `FieldErrorComponent` presentation. Server errors are
attached to controls, cleared only when the edited control changes, and kept
separate from safe form-level messages. Duplicate identity conflicts retain the
existing review/override workflow without exposing backend detail text.

When contact or demographic capabilities are revoked, the Person write draft is
redacted immediately and protected controls/errors are cleared. Backend
authorization remains authoritative; this client behavior prevents stale
protected values from remaining in the editable draft.

The Staff CRM People experience is the frontend for the backend-owned Person domain. It is not an independent source of truth: API permissions, BUSINESS-only visibility, identity checks, lifecycle rules, and audit creation remain authoritative on the Django API.

Related guides:

- [People backend guide](../../elevate-mk-api/docs/people-domain-backend.md)
- [People staff business guide](people-domain-business-guide.md)
- [Historical Imports frontend guide](historical-imports-frontend.md)

## Routes and Access

The protected CRM shell contains these Person routes:

- `/people`: People directory.
- `/people/new/contact`: create a Contact.
- `/people/new/member`: create a Person with an active Membership.
- `/people/:id`: Person Overview.
- `/people/:id/edit`: edit Person-owned fields.

CRM staff authentication is required before entering the shell. `CRM_ADMIN`, `CRM_MANAGER`, and `CRM_VIEWER` can read the People experience. The interface enables operational writes only for Admin/Manager; the API enforces the same rule. A Django Admin user or superuser is not automatically an operational CRM user.

## Directory

`PeoplePageComponent` implements a server-side directory with search, filters, ordering, page size, pagination, loading, empty, and retry states. Rows navigate with an actual router link to the Person Overview, preserving keyboard access.

Directory columns are Name, Email, Mobile, Job title, Type, Location, and Status.
The list-specific `PersonDirectoryItem` reads `job_title` and
`relationship` from the API. Missing or blank titles display `-`. The UI maps
`ACTIVE_MEMBER` to Member, `FORMER_MEMBER` to Former member, and `CONTACT` to
Contact; it does not infer type from archive state or other Person fields.
Status uses `archived_at` for Active/Archived. Type badges use muted blue for
Member, gray for Contact, and amber for Former member; status badges use soft
green for Active and darker gray for Archived.

Clicking non-interactive row space opens the existing Overview. The Person name
remains a native link, supporting Enter/Space activation and visible row focus
without replacing table semantics or adding duplicate tab stops. Child controls
can handle their own clicks. Cells retain `data-label` values for stacked mobile
rows. Wider tables scroll within their wrapper, and long values wrap.

Search remains wide; Record state, Order by, and Page size use compact widths
and wrap as space narrows. The redundant shell title card is hidden only on the
directory, with the tablet/mobile Menu button retained. Add person
sits on the right of the compact display-control panel for permitted
staff, wrapping below the controls when space narrows. Search starts the directory.

Directory state is URL-owned. `people-directory-query.ts` parses and serializes `q`, repeated `relationship`, `location`, `industry`, `career_stage`, `interest`, `skill`, and `tag`, plus `record_state`, `ordering`, `page`, and `page_size`. The page observes route query parameters, maps them to the typed query state, and uses `switchMap` for the API request. This keeps deep links, browser back/forward, refresh, and stale-request handling deterministic.

The UI defaults to active records, last-name ordering, page 1, and 25 records per page. It uses repeated query keys for multi-select filters, matching the API contract. Do not introduce local filtering or frontend-calculated directory results.

`PeopleDirectoryFiltersComponent` keeps explicit Search and the Filters button
on the directory, with applied filter chips beneath Search. Record state,
Order by, Page size, and Add person remain in the existing action panel.

Filters opens the shared `CrmDrawerComponent` with a temporary copy of the seven
advanced filter categories. Checkbox, exact-location, and taxonomy edits affect
only that draft. Apply emits a patch through the existing URL serializer and
request flow; closing discards the draft. Clear all clears only draft categories
until Apply. An external URL change closes an obsolete draft.

`FilterMultiselectComponent` provides locally searchable native checkbox lists
for Industry, Interests, Skills, and Tags. Selected IDs appear as removable chips,
including unresolved IDs with their existing fallback labels. Search never
creates taxonomy values or triggers directory requests. Relationship and Career
stage remain compact visible checkbox groups. Exact-location trimming and
matching semantics are unchanged.

Applied chips derive exclusively from the URL-backed query. Removing one emits
only its category patch, retains unrelated selections/page size, and uses the
existing page-reset behavior. The main Clear filters action retains its original
reset semantics, including resetting Search, Record state, and Order by while
preserving page size. Filters (N) also retains its established definition:
individual advanced selections plus non-empty Search, non-default Record state,
and non-default Order by; page/page size are not counted.

Because filter state is shareable in the URL, future CRM areas can link directly to a meaningful People view without inventing a second directory-state mechanism. No Dashboard feature is implied by this readiness.

## Create and Edit

The directory opens `AddPersonDrawerComponent`, using the shared `CrmDrawerComponent` native modal and containing
the existing `PersonWritePageComponent` in drawer mode. It shares the same
`PersonFormComponent`, requests, and collision-review controller as the retained
`/people/new/member` and `/people/new/contact` routes. The drawer defaults to
Member and offers a labelled radio-card choice between two creation modes:

- **Add Contact** creates a Person without a Membership.
- **Add Member** creates the Person and active Membership in the backend's single authoritative workflow.

The Member join date is required. Switching to Contact hides Membership and
omits its fields from the request, while preserving the date locally if staff
switch back. Edits and type changes invalidate any pending collision review.
Closing a drawer with unsaved values asks for confirmation; pending requests
block closing and repeat submissions. Native modal focus containment, initial
title focus, Escape handling, and focus restoration support keyboard use.
Successful creation closes the drawer and retains navigation to the new Person.
Opening or cancelling the drawer leaves the directory URL untouched.

Editing changes only Person-owned demographics and contact fields. Professional Profile is not edited through the general Person form. The UI sends the API's canonical demographic values; presentation helpers handle labels and accepted user-facing values.

If the create API returns an identity-collision response, the UI presents the candidate evidence for an explicit staff decision. It must not auto-confirm a collision, merge two people locally, or reuse an ID based on name. The confirmation retry uses the backend's reviewed-override contract; stale evidence remains a backend-controlled conflict.

The write workflow composes `PersonFormComponent`, `PersonDuplicateConflictComponent`, and the shared `ConfirmationDialogComponent`. Reuse those components for future Person create flows instead of creating a second override UX.

## Person Overview

Person Detail is a profile workspace with an initials avatar, authoritative
relationship badge, available job/location details, contact details, and Edit
person. Archive/Restore live in the keyboard-accessible overflow disclosure,
retaining the existing archive confirmation and lifecycle handlers.

Overview, Membership, Notes, and History use URL fragments (for example
`/people/11#membership`); absent or unavailable fragments show Overview.
Overview uses two columns above the shared medium breakpoint and one below it.
It contains Personal details, a Membership summary, Professional Profile, Skills,
Interests, and Tags. Detailed membership controls live in Membership. Notes and
History retain their permission gates; sections remain mounted across navigation
to preserve drafts/filter state. Record metadata is collapsed in History, whose
events use a compact timeline presentation.

Edit person reuses the existing write controller and Person form in
`CrmDrawerComponent`. The server's saved Person response updates the displayed
Person fields without leaving the profile. The existing edit route still works.
Professional Profile uses the same drawer with its existing form/controller and
overview refresh. Both retain pending/error handling and confirm dirty closes.

The detail route loads `GET /people/{id}/overview/` and renders the current aggregate projection. It contains:

- Identity and Person-owned details, record status, and archive/restore controls where permitted.
- Professional Profile: optional job, company, industry, career stage, and LinkedIn details.
- Skills, Interests, and Tags: current assignments with catalog-backed add/remove actions for authorized staff.
- Membership: derived relationship state, Membership details, Make Member for eligible Contacts, and End Membership for active Members.
- Internal Notes: visible and mutable only for Admin/Manager.
- Audit History: read-only history; the backend omits sensitive Internal Note audit events for Viewer access.

After domain mutations, the view refreshes the authoritative overview. Person-only drawer saves replace the Person projection with the API response. Archived records remain viewable but the UI does not offer normal mutation actions.

The screen uses the shared `CrmSectionCardComponent`, status badge, state-message, and Person lifecycle-action patterns. Taxonomy assignment components load their catalogs only when an authorized user opens the relevant assignment UI, and reuse the current overview after the mutation succeeds.

## UI and Service Boundaries

`PeopleService` owns the HTTP calls for People, overview, lifecycle, membership, profile, taxonomy assignments, notes, and audit history. Components hold UI state, form validation, pending/error presentation, and navigation only. API models in `core/people/people.types.ts` must retain backend response fields even when a particular screen does not currently display all of them.

The service uses the configured API base URL and the application's session/CSRF HTTP infrastructure. It does not manage the Django `sessionid` directly. Unsafe requests continue using the established credentialed session and CSRF flow.

Age and gender options use the shared Person demographic helpers so UI labels and canonical backend values stay aligned. Do not add a second local copy of those vocabularies.

## Historical Imports Boundary

Historical Imports is an administrative workflow that may create or reuse People after reconciliation. It is not a substitute for normal People create/edit UI. The People directory and overview display the resulting authoritative CRM records; the imports screens retain source-row provenance, review decisions, and batch outcomes.

Do not add source-specific identity resolution or authoritative-import rules to People components. See [Historical Imports frontend guide](historical-imports-frontend.md) and the [backend guide](../../elevate-mk-api/docs/historical-imports-backend.md).

## Extension Rules

## Attendance visibility restrictions

Person profiles expose the Phase 3H CRM Admin attendance-restriction panel.
It uses the person-centric API with active, removed and all-history filters,
server-side pagination, required reasons and explicit removal confirmation.
An Event participant context reuses the same panel with the current Event
preselected. These controls are separate from member preferences, account
access and registration lifecycle operations; backend CRM Admin authorization
remains authoritative.

When extending this UI:

- Keep directory query state in the URL and backend filtering on the server.
- Keep new relationship domains in their own components/services instead of expanding Person DTOs speculatively.
- Use the overview refresh pattern after mutations.
- Preserve accessible semantic controls, labels, real links, focus states, and pending/error feedback.
- Treat backend `401`, `403`, `404`, and `409` as authoritative outcomes, not cases to work around in the browser.

## Focused Test Coverage

Focused specs cover directory query parsing/serialization, repeated query values and URL behavior, directory component states, Person forms and duplicate confirmation, detail sections, lifecycle actions, notes, and audit history. Existing tests are component/service focused; documentation does not imply that the full Angular suite was run for a documentation change.

## Phase 1B.1 privacy presentation

People components consume the API `privacy` indicators and projected field
values. `StaffAccessService` is the single frontend capability-state source;
it does not replace backend authorization. Search placeholders and form
controls reflect effective contact/demographic capability state. On revocation,
in-memory directory, detail, and edit state is redacted, and tracked response
effects re-redact late in-flight responses. Protected values are not written to
browser storage.

The API remains authoritative for masking, search filtering, write rejection,
record scope, and superuser behavior. This document records source-level
implementation and the recorded CRM suite/build evidence; targeted
runtime/browser validation and cross-repository deployment compatibility remain
unverified. Final hardening remains outstanding.

## Frontend component file organization

Application UI components use separate TypeScript, HTML, CSS, and applicable
component-spec files. Component metadata references external templates with
`templateUrl` and external styles with `styleUrl` or `styleUrls`; component
logic and state remain in TypeScript. GDPR Phase 1A/1B.1 components converted
under this stage include Privacy Administration, Legal Holds, Person Privacy
Audit, People Directory, directory filters, Person form, Person write, and
Person detail. Existing unrelated legacy inline components remain outside this
stage and are tracked for consolidated UI polishing.
