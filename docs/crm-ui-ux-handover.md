# Elevate MK CRM UI/UX Polish Handover

Last updated: 2026-09-07

Scope: handover for a new Codex session focused on major Staff CRM UI/UX polish. This is implementation context, not a request to change business rules or API contracts.

## 1. Project Overview

Elevate MK Staff CRM is the internal relationship-management application for People, Membership, professional information, classifications, internal notes, audit history, and controlled historical-data import.

V1 is functionally mature. The next priority is a consistent, polished CRM UI foundation before the Dashboard is built.

- Backend/API repository: `elevate-mk-api` using Django 6.1, Django REST Framework, PostgreSQL, session authentication, and drf-spectacular.
- Frontend repository: `elevate-mk-crm` using Angular 21, standalone components, signals, RxJS, Angular Router, and Vitest.
- Repositories are separate. Frontend work must preserve the API contract; backend remains authoritative for permissions, lifecycle, identity, and import business rules.
- Reuse the existing shared components and patterns where they exist. Do not create parallel behavior for visual reasons.

Major implemented domains: custom User/authentication, People, Membership, Professional Profile/Industry, Skills, Interests, Tags, Notes, Audit Events, staff roles, Historical Imports, Event/EventParticipation, and password recovery.

## 2. Current Functional Status

The following are implemented and should be treated as working behavior:

- People directory with server-side search/filter/order/pagination.
- Person Overview with personal details, Membership, Professional Profile, Skills, Interests, Tags, Internal Notes, Audit History, and archive/restore.
- Add Contact, Add Member, Person edit, duplicate-collision review, and explicit separate-Person override.
- Active/Former Membership lifecycle, Professional Profile create/edit, and taxonomy assignment/removal.
- Role-aware Notes and Audit History presentation.
- Password recovery using the existing session-authentication environment.
- Historical Imports V1, including Membership Form and Eventbrite upload, reconciliation, identity review, validation messages, authoritative Add to CRM, and imported read-only outcomes.
- Event/EventParticipation import domain. Eventbrite can create/reuse People, Events, and participations; it does **not** create Memberships.

Historical Imports V1 is considered functionally complete. Do not turn visual polish into a rewrite of reconciliation or import semantics.

## 3. Current Frontend Architecture

Application routes are in `src/app/app.routes.ts`. Authenticated CRM routes sit inside `StaffCrmShellPageComponent`; `/people` is the default route. People routes are `/people`, `/people/new/contact`, `/people/new/member`, `/people/:id`, and `/people/:id/edit`. Administration and Historical Imports are CRM_ADMIN-only routes.

The shell provides the persistent sidebar, responsive off-canvas menu, page header/title, user panel, and outlet. Current shared UI components live in `src/app/shared/ui/`:

- `CrmSectionCardComponent`
- `ConfirmationDialogComponent`
- `DetailListComponent`
- `StateMessageComponent`
- `StatusBadgeComponent`

People also has focused reusable components: directory filters, Person form, duplicate-conflict view, lifecycle actions, Notes section, and Audit History section. Imports reuse `ConfirmationDialogComponent`, `StateMessageComponent`, import type/label helpers, and one reconciliation service.

Current visual language is light, restrained, and CSS-in-component. `src/styles.scss` supplies only global reset/background/font basics; there is no formal token layer or reusable button/input/table primitive yet. Many components repeat near-identical button, card, table, form-control, spacing, and responsive CSS. This is the main structural opportunity for polishing.

Responsive behavior already exists in the shell, directory, filters, tables, and several feature screens. Preserve it while consolidating patterns; do not assume every component has been manually tested at all breakpoints.

## 4. People Directory UX

The directory is one of the most important screens. Its URL is the **sole source of directory state**.

- `src/app/core/people/people-directory-query.ts` parses and serializes state.
- Query fields: `q`; repeated `relationship`, `location`, `industry`, `career_stage`, `interest`, `skill`, `tag`; plus `record_state`, `ordering`, `page`, and `page_size`.
- Defaults are omitted from canonical URLs: active records, last-name ordering, page 1, page size 25.
- `PeopleService` uses repeated `HttpParams` values for multi-select filters.
- `PeoplePageComponent` observes query parameters and uses `switchMap`, so refresh, browser back/forward, deep links, and stale request cancellation work predictably.
- Filters include explicit search, relationship/career-stage/catalog multi-selects, exact-location chips, record state, ordering, and page size.
- Unresolved catalog IDs remain visible as removable fallback chips instead of silently changing a deep link.
- Clear filters preserves page size.

UI polish must not move this state to component-only memory, change query names, remove repeated values, or locally filter API results. Dashboard links should eventually use these canonical directory URLs.

## 5. Person Detail UX

`PersonDetailPageComponent` loads the backend Person Overview projection and displays a detail page built from section-card/detail-list patterns:

- identity/status and archive/restore actions
- personal details and record information
- Professional Profile
- Skills, Interests, and Tags
- Membership, including Make Member and End Membership
- Internal Notes for CRM_ADMIN/CRM_MANAGER
- Audit History for CRM staff, subject to backend filtering

After a mutation, the page refreshes the authoritative overview rather than reconstructing the aggregate in the browser. Archived People remain viewable but normal mutations are unavailable. Reuse this refresh and loading/error approach when polishing the section layout.

## 6. Person Creation UX

`PersonWritePageComponent` is the shared route component for Add Contact, Add Member, and edit. It composes `PersonFormComponent`, `PersonDuplicateConflictComponent`, shared `ConfirmationDialogComponent`, and state-message behavior.

- Add Contact creates a Person without Membership.
- Add Member creates a Person and active Membership through one backend workflow.
- Possible email/mobile identity collisions show candidate warnings and require staff review.
- **Create separate Person** is an explicit confirmation flow, not an automatic merge or bypass.
- The backend can reject a retry as stale collision evidence; the UI must preserve that controlled error path.

Do not remove confirmation, pending, double-submit, or role guards during visual changes.

## 7. Historical Imports UX

Routes: `/imports`, `/imports/:id`, `/imports/:id/review/:recordId`. They are visible and routable only to CRM_ADMIN in the current frontend.

- Batch list: upload entry point, batch cards, status/counts, loading/empty/error states.
- Upload: Membership Form and Eventbrite choices through the shared upload component.
- Membership Form: upload -> reconciliation/review if needed -> ready -> Add to CRM -> imported/read-only.
- Eventbrite: upload -> `STAGED` -> **Analyze buyers** -> reconciliation/review -> ready -> Add to CRM -> imported/read-only.
- Review: candidate cards, source/evidence, Same Person/Different Person decisions, and confirmation for strong collision decisions.
- Batch preview: Source, Contact, Decision, Destination; invalid rows show backend validation reasons and `Excluded` destination.
- After import, the preview remains as historical `Import results` and shows actual resolved People.
- Add to CRM has confirmation, loading/one-click protection, and safe 409 refresh behavior. It posts to the shared import endpoint with no invented frontend logic.

The shared success banner shows Added to CRM, success copy, Processed, People created, and People matched. Membership Form retains its useful Membership-created/skipped information. Eventbrite deliberately keeps Events/participations/skipped metrics out of the banner even though the API result type retains them for detailed/future reporting.

## 8. Permissions

Frontend visibility is role-aware but is not authorization:

- `CRM_ADMIN`: full current CRM management and Administration/Historical Imports access.
- `CRM_MANAGER`: normal People operational writes, but not administration/import workspace.
- `CRM_VIEWER`: People read access; no normal Person mutation and no Internal Notes.

Django `is_staff` and `is_superuser` are not CRM roles. Membership is not staff access. The API is authoritative for every action, including actions hidden or disabled in the browser.

## 9. Agreed Design Principles

- Major UI polish happens now, before Dashboard.
- Improve structural reuse as part of polish, but do not redesign working business logic.
- Do not rewrite working feature architecture solely for visuals.
- Prefer practical shared primitives over one-off screen styling.
- Establish one consistent, accessible CRM design language.
- Dashboard is built after this foundation and must reuse it.
- A later screen-by-screen final consistency/accessibility pass is expected.
- Avoid a huge late structural refactor by making reusable decisions now.

## 10. Visual Direction

Use the agreed dashboard mockup as direction, not as a literal specification:

- clean professional CRM with a light workspace
- strong hierarchy and compact information density
- restrained card surfaces, subtle borders/shadows, and clear section headings
- polished but practical sidebar/navigation
- accessible contrast and readable type
- consistent spacing and action hierarchy
- responsive layouts

Avoid flashy decoration or a generic dashboard clone. Existing branding is intentionally restrained.

## 11. Recommended Design-System Foundation

First audit the current frontend and propose a small layer that builds on existing shared components:

- colour, typography, spacing, radius, elevation, container-width, and breakpoint tokens
- page header and section/card primitives
- primary/secondary/destructive/quiet button variants
- input, select, checkbox/radio, validation, and form-group primitives
- status badges, chips, tables, pagination, dialogs, banners, and state messages
- sidebar/navigation states and responsive behavior

Prefer SCSS/CSS custom properties and shared components/styles where appropriate. Migrate incrementally: establish a primitive, apply it to a representative screen, then reuse it. Do not require a wholesale rewrite of inline component styles in one step.

## 12. Recommended Polish Order

1. Audit existing UI, shared components, and repeated styles.
2. Define/refine tokens and shared primitives.
3. Polish global shell, sidebar, header, and page containers.
4. Polish People directory.
5. Polish Person Overview.
6. Polish Add Member/Add Contact.
7. Polish Historical Imports.
8. Review responsive/mobile behavior.
9. Build Dashboard using the established system.
10. Perform the later final consistency/accessibility pass.

## 13. Testing and Validation Workflow

### Increment 2 shared error handling status

Venue and Space write editors, plus Venue operations/catalogue error paths,
were migrated to the shared API validation parser and field-error foundation.
The Increment 2 regression spec was added but not executed. Final hardening
must still run the complete Angular and Django regression suites, browser and
authorization-revocation checks, and the PostgreSQL archive-versus-Agenda
mutation concurrency verification. The known Windows concurrency execution
blocker and final backend lifecycle acceptance from Increment 1A remain open.

### Increment 3 shared error handling status

People and Staff Management write workflows now use the shared field-error and
API parser foundation. The migration covers Person forms, protected draft
redaction after capability loss, staff onboarding, invitation acceptance and
Administrator proposal decisions. Regression coverage was updated but remains
unexecuted. Final hardening must verify People privacy revocation, staff
approval/invitation workflows, complete Angular and Django suites, browser UAT,
and all previously deferred Increment 1A and Increment 2 requirements.

### Increment 4 shared error handling status

Marketing campaign creation and provider-preparation failures now use the
shared API validation parser and safe provider-message presentation. Campaign
creation maps server name errors to the shared field-error component while
preserving the audience draft and duplicate-submit guard. Event category/tag
inline creation and facility/layout inline creation use the same field-error
and selective-clearing pattern. Catalogue facility, category and layout
drawers now use a reactive validation form, shared field errors, selective
server-error clearing, first-invalid focus, and the shared safe API fallback.
Impact-preview, lifecycle, reorder, authorization and change-aware catalogue
command contracts remain unchanged. Regression coverage was added but remains
unexecuted under the deferred testing policy.

Final hardening must verify Marketing consent and capability revocation,
provider-error sanitization, campaign lifecycle and preparation conflicts,
catalogue duplicate-name and stale-impact handling, complete Angular and
Django suites, browser accessibility checks, and all previously deferred
Increment 1A, Increment 2, Increment 3 and Increment 4 requirements.

### Increment 5 shared error handling status

The shared API validation foundation now traverses nested `FormGroup` and
`FormArray` structures, preserves indexed paths for nested object errors,
supports exact and wildcard field aliases, maps nested group/array errors, and
focuses the first invalid enabled control without exposing raw response data.
Flat-form behavior remains compatible. No production consumer currently uses a
FormArray, so no feature workflow was rewritten; focused utility regression
coverage was added for indexed mapping, aliases, group/array errors, selective
clearing and client-error preservation. Tests remain unexecuted under the
deferred testing policy.

### Increment 6 application-wide consistency review

The CRM frontend was inventoried across authentication, People, Staff
Management, Events, Agenda, Speakers, Sponsors/Sponsorships, Venues/Spaces,
Marketing, Imports, Legal Holds, Privacy Administration, catalogues, media
workflows, drawers and confirmation dialogs. Existing compliant migrations were
left unchanged. The Speaker create/edit/assignment workflow was brought onto
the shared parser, `FieldErrorComponent`, selective API-error clearing,
accessible field associations and first-invalid focus. Its duplicate-review
conflict remains a dedicated domain flow and continues to preserve the draft.

Justified exceptions remain explicit: authentication uses generic
anti-enumeration and invalid-link messages; Legal Holds and Privacy
Administration use domain command/proposal feedback with protected-state
invalidation; Imports and media workflows present file or operational failures;
and Event taxonomy uses a signal-based inline classification editor with
impact/lifecycle confirmation actions. These flows must not expose raw API
payloads or be forced into field validation where there is no field-owned
request. The taxonomy editor's local fallback parser is a migration candidate,
but is not a blocker because it presents only a safe generic fallback and its
classification mutations are not ordinary form submissions.

Increment 6 source review found no new backend contract, permission, media
delivery or privacy boundary changes. Automated tests, type checks, builds and
browser accessibility verification remain deferred to Phase 9 final hardening;
the new Speaker regression coverage is recorded as added but not executed.

### Agenda schedule-field presentation

The Agenda drawer derives Event-local calendar days from the authoritative Event
schedule and timezone. Single-day Events expose only a required time control;
multi-day or overnight Events expose a restricted Event-day select plus a time
control. The existing datetime API contract remains unchanged: the selected
Event-local day and time are converted with the shared timezone utility before a
create or change-aware update request. Existing edit values are reconstructed
from the saved timestamp, and schedule-boundary or DST-invalid values remain
backend-authoritative. Regression coverage is added but unexecuted.

### Shared Error Handling final hardening register

This is the authoritative consolidated register for Increments 1A–6. It
records implementation evidence separately from runtime acceptance; no item
marked unexecuted, deferred or blocked is a passed check.

| Requirement | Evidence status | Final hardening action or limitation |
| --- | --- | --- |
| Increment 1A Agenda lifecycle and denial-audit remediation | Implemented / source-inspected; runtime unverified | Run the complete Django suite, final Agenda lifecycle acceptance, and the independent denial-audit verification. |
| Increment 1A PostgreSQL archive-versus-Agenda mutation concurrency | Blocked / unexecuted | Execute in the approved PostgreSQL environment; the existing Windows execution blocker remains. |
| Increment 2 Venues, Spaces, Sponsors and Sponsorships regression coverage | Implemented / unexecuted | Run targeted and complete Angular/Django coverage, browser authorization-revocation checks and protected-media expiry checks. No independent Increment 2 specialist findings are recorded; specialist approval is not claimed. |
| Increment 3 People and Staff regression coverage | Implemented / unexecuted | Run privacy revocation, staff invitation, approval and authorization UAT. |
| Increment 4 Marketing, Brevo and catalogues regression coverage | Implemented / unexecuted | Verify consent/capability revocation, provider-error sanitization, campaign lifecycle, catalogue impact-preview, duplicate-name and revision-conflict behavior. |
| Increment 5 nested validation utility coverage | Implemented / unexecuted | Run indexed mapping, aliases, nested group/array errors, selective clearing and client-error preservation specs. |
| Increment 6 Speaker and cross-module consistency coverage | Implemented / unexecuted | Run Speaker field mapping, draft preservation, accessibility and application-wide regression coverage. |
| Application-wide FieldError regression | Implemented / unexecuted | Run shared-component, Agenda and Speaker coverage for valid touched/dirty controls, optional fields, explicit server errors, accessibility visibility and mixed valid/invalid submissions. |
| Application-wide validation styling regression | Implemented / unexecuted | Run browser verification that every visible invalid control retains the shared error border across focus changes, corrected controls recover normal styling, and focus indicators remain independently visible. |
| Application-wide form submission eligibility | Implemented / source-inspected; regression coverage added but unexecuted | Run Agenda, Speaker, People, Venue/Space and cross-module submit eligibility coverage, including valid/invalid, pending, permission, conflict, no-op edit, server recovery, duplicate submission and nested-form cases during Phase 9. |
| Event detail section layout consistency | Implemented / source-inspected; regression coverage added but unexecuted | Verify Agenda, Speakers and Sponsorships headers, stable section actions, permission-aware shared empty states and responsive/browser presentation during Phase 9. |
| Agenda Event-local day and time selection | Implemented / source-inspected; regression coverage added but unexecuted | Verify single-day time-only presentation, restricted multi-day/overnight days, Event timezone/DST conversion, edit preservation, schedule boundaries and unchanged PATCH omission during Phase 9. |
| Agenda populated programme presentation | Implemented / source-inspected; regression coverage added but unexecuted | Verify date grouping, Event-local times, responsive wrapping, icon-action keyboard focus, speaker identity fallback and read-only/archived presentation in browser during Phase 9. |
| Dynamic FormArray additions, removals, reordering and stale responses | Implemented / unexecuted | Run the new snapshot-guard specs for stale indexed responses and unrelated error preservation. Consumers must capture structure before asynchronous submission. |
| Complete Angular regression suite | Passed — Phase 9.2 | `npm test -- --no-watch --no-progress`: 152 test files and 1,066 tests passed on 2026-12-10. |
| Complete Django regression suite | Deferred / unexecuted | Execute during Phase 9 final hardening. |
| Application and specification TypeScript checks | Passed — Phase 9.2 | Both `tsconfig.app.json` and `tsconfig.spec.json` no-emit checks passed on 2026-12-10. |
| Angular production build | Passed with existing warnings — Phase 9.2 | `npm run build` completed on 2026-12-10; existing component-style budget warnings remain. |
| Browser accessibility verification | Deferred / unexecuted | Verify labels, unique error IDs, `aria-describedby`, invalid-field focus, keyboard behavior, drawers and dialogs. |
| Cross-module draft preservation and validation consistency | Deferred / unexecuted | Verify failed requests, conflicts, selective clearing, duplicate-submit prevention and protected-state invalidation across migrated modules. |
| Specialist findings and approvals | Unverified | Available Increment 2 evidence records no independent findings and makes no approval claim; no new specialist review was requested for Increment 6. |
| Existing build warnings | Reconfirmed — Phase 9.2 limitation | Production build passed; existing `anyComponentStyle` budget warnings remain and do not block compilation. |
| Environmental limitations | Blocked / limitation | PostgreSQL concurrency remains blocked on Windows; production origin, protected-media storage configuration and related operational evidence remain environment-dependent. |
| Final runtime acceptance | Deferred | Frontend automation is clean, but browser/UAT, backend release requirements, authorization/privacy runtime checks, PostgreSQL concurrency and operational evidence remain outstanding. |

Events and protected-media acceptance requirements remain governed by
`docs/events-frontend.md`, `docs/venues-frontend.md` and the cross-repository
media-delivery standard; this register links their outstanding evidence rather
than duplicating those contracts.

### Phase 9.1 backend hardening evidence — 2026-12-10

Phase 9.1 verification used the API repository's `ElevateTestRunner` against
fresh, dedicated PostgreSQL test databases. The operational database was not
used, and all test databases were destroyed by the runner after each command.

| Check | Result | Evidence and limitation |
| --- | --- | --- |
| Django system check | Passed | `manage.py check` reported no issues. |
| Migration drift check | Passed | `makemigrations --check --dry-run --noinput` reported no changes. |
| Migration plan | Passed | `migrate --plan` reported no planned operations. |
| Targeted Events/Sponsors hardening | Passed | 291/291 tests passed with S3 disabled in-process to avoid unavailable external storage. |
| Speaker photo focused coverage | Passed | 7/7 tests passed with S3 disabled in-process; the default-storage run was blocked by the local proxy refusing S3 connections. |
| Complete Django regression suite | Passed | 1,972/1,972 tests passed in 281.028 seconds with the corrective migration applied and S3 disabled in-process. Existing non-fatal OpenAPI schema warnings and mocked provider/audit error logs were emitted as expected. |
| Agenda model, API and service integrity coverage | Passed | 29/29 focused tests passed after correcting the constraint name, using `TransactionTestCase`, adding the corrective migration and covering cross-Event association updates. |
| PostgreSQL archive-versus-Agenda concurrency | Unverified / blocked | No dedicated current-head test exists. Source review confirms Event-first locking, but reliable concurrent archive-versus-create/edit/remove/publish/unpublish/schedule evidence remains outstanding; Windows multiprocessing limitations remain applicable. |

The confirmed defect was in committed migration `0016_event_agenda_foundation`,
which reused one PL/pgSQL trigger function across tables with different
columns. PostgreSQL then raised `record "old" has no field "event_id"` or
`"agenda_id"`. Migration `0017_fix_agenda_ownership_triggers` now replaces
that function and its bindings with table-specific ownership functions,
preserving the deferred cross-Event constraint trigger and all ownership
guards. The deferrable-uniqueness test also contained an incorrect constraint
name; it now references the migration's actual
`event_agenda_item_start_unique` constraint.

Fresh migration-chain execution, an isolated upgrade from migration 0016 to
0017, and the complete Django suite passed after the correction. Dedicated
PostgreSQL archive-versus-Agenda concurrency evidence remains a release
requirement and was not claimed as passed here.

- Add or update focused tests when UI behavior changes.
- Do **not** run tests during intermediate polish unless explicitly requested.
- Use lightweight validation while iterating: `npm run build` and `git diff --check`.
- Frontend and backend tests are accumulated for final hardening.

### Phase 9.2 frontend hardening evidence — 2026-12-10

The complete Angular suite passed with 152 test files and 1,066 tests. The
application and specification TypeScript checks also passed. Focused remediation
coverage passed for shared FieldError behavior, selective server-error clearing,
Agenda and Speaker workflows, catalogue and taxonomy untouched-field
accessibility, media submission eligibility, and People draft/error
preservation.

The corrected defects were within the approved frontend hardening scope:

- `FieldErrorComponent` now preserves the correct visible message when client
  and API errors coexist, suppresses fallback messages for untouched controls,
  and refreshes safely as control state changes.
- `PersonFormComponent` clears only the changed control's API error; People
  validation fallbacks and field summaries remain actionable and privacy-safe.
- Agenda and Speaker regression harnesses now wait for signal/input updates and
  provide the required API configuration; Agenda header actions use the shared
  action-group class.
- Media eligibility and catalogue/taxonomy accessibility regressions now match
  the shared submission and validation visibility standards.

The production build completed successfully with existing `anyComponentStyle`
budget warnings across shared and feature styles. Playwright test discovery
listed four smoke tests and the local browser cache is present, but browser UAT
was not executed because those tests require running local frontend/API services
and authenticated test state. Browser accessibility, responsive presentation
and runtime authorization acceptance therefore remain deferred.

Phase 9.2 automated frontend hardening is clean; final runtime acceptance is not
claimed. This register remains authoritative for the outstanding backend,
PostgreSQL concurrency, protected-media, privacy, permission-revocation, staff
approval, provider-error, catalogue impact-preview, cross-module
draft-preservation and browser verification requirements.

### Phase 9.3 security and privacy hardening evidence — 2026-12-10

The independent OWASP review found no confirmed Critical or High issue. No
specialist approval is claimed. Medium findings and dispositions are recorded
in the API `EVENTS_TESTING.md` register: media MIME validation is partially
remediated; media and general Event stale-revision protection remain deferred;
Agenda migration rollback no longer restores the defective trigger; and
protected API documentation now uses `CrmSessionAuthentication`.

CRM changes in this stage invalidate protected Sponsorship state on capability
loss, gate Space writes until the parent Venue lifecycle is known, and discard
late protected gallery reorder responses after access loss. Application and
specification TypeScript checks passed, the Angular suite passed 1,067/1,067,
and the focused Venue operations suite passed 13/13. Browser authorization,
privacy, accessibility and responsive UAT remain deferred.

The following remain outstanding for final runtime hardening: PostgreSQL
archive-versus-Agenda concurrency, real S3/provider behavior, media and Event
revision contracts, deeper media structural validation, permission-revocation
UAT, staff approval UAT, provider-error UAT, catalogue impact-preview and
revision-conflict UAT, cross-module draft preservation, deployment parity and
Python-version parity. Existing production-build style budget warnings remain
non-blocking environmental warnings.

The complete Django run attempted 1,973 tests on disposable PostgreSQL but is
not accepted as passed: 11 provider/Windows concurrency errors remained. The
stale documentation-authentication assertions found in that run were corrected
and the focused documentation class passed 6/6. This distinction is retained
to avoid treating an environmental full-suite failure as a clean acceptance.

### Phase 9.3 reconciliation evidence — 2026-12-10

The complete Django suite was rerun with isolated local storage
(`USE_S3_STORAGE=false`) and passed **1,978/1,978**, including five dedicated
Agenda PostgreSQL concurrency tests. The earlier 11-error result is retained
as historical evidence: S3-backed compensation tests used an unavailable
provider, Windows concurrency workers observed incomplete test schema state,
and documentation tests asserted the superseded stock session authenticator.
The focused documentation class subsequently passed 6/6. Real S3 integration
and browser/runtime authorization verification remain release requirements.

Migration 0017 reconciliation found and corrected a reverse/reapply
idempotency defect. The reverse path intentionally retains corrected ownership
triggers, and forward migration now drops/recreates them safely. Disposable
PostgreSQL migration verification and Agenda archive-race coverage passed.

The independent OWASP follow-up found no new Critical or High issue. It
reconfirmed the unresolved Medium EventMedia stale-write/revision risk and
residual low-to-medium structural media validation limitation. Its separate
migration-reversal observation was superseded by the current corrected source
and disposable migration verification; no specialist approval is claimed.

## 14. Do Not Break Checklist

- URL-driven People filters and canonical/deep-link behavior.
- Duplicate override confirmation and stale-collision protection.
- Role-aware visibility and backend-authoritative permission outcomes.
- Import reconciliation, source-specific Eventbrite analysis, Add to CRM, and imported read-only state.
- Contact versus Membership distinction; Eventbrite must never create Membership.
- Notes and Audit History role visibility rules.
- Archive/restore lifecycle behavior.
- Loading, pending, and double-submit guards.
- Existing API paths, payloads, and response contracts.

## 15. Current UI Warnings and Technical Debt

Verified from the 2026-09-07 production build:

- Initial bundle is 503.94 kB, 3.94 kB above the configured 500 kB warning budget.
- `person-detail-page.component.ts` styles are 4.11 kB, 107 bytes above the 4 kB `anyComponentStyle` warning budget.

Observed architecture debt, suitable for incremental polish:

- Repeated component-local CSS for primary/secondary buttons, cards, tables, form controls, pagination, and state surfaces.
- No central design tokens beyond global base styles in `src/styles.scss`.
- Several feature components contain large inline templates/styles, especially Person Detail and import pages.
- Responsive handling exists but is per-component; inspect narrow layouts as each screen is migrated.

No current build error was found. Do not attempt bundle reduction by removing required feature behavior; consolidate shared styling first and assess afterward.

## 16. Dashboard Next

Dashboard is the next major functional UI feature, **after** this polish. Current direction: People, Active Members, Contacts, Former Members, growth, community profile, Events, attention items, and quick actions.

It should consume a dedicated backend projection and link to canonical People directory URLs. Do not implement Dashboard in this handover/polish-start task, and do not fabricate metrics from existing list data.

## 17. Recommended First Task

Start by auditing the shell and existing shared UI components, then propose a small token/primitives plan with an incremental migration path. Use the People directory as the first representative feature screen because it exercises forms, filters, chips, tables, pagination, states, and role-aware actions while its behavior is well constrained by URL state.

Inspect first:

- `src/styles.scss`
- `src/app/features/auth/staff-crm-shell-page.component.ts`
- `src/app/shared/ui/`
- `src/app/features/people/people-page.component.ts`
- `src/app/features/people/people-directory-filters.component.ts`
- `src/app/features/people/person-detail-page.component.ts`
- `src/app/features/people/person-write-page.component.ts`
- `src/app/features/imports/`
- `src/app/core/people/people-directory-query.ts`
- `docs/people-domain-frontend.md` and `docs/historical-imports-frontend.md`

Uncertainties to confirm before deciding scope: the precise dashboard mockup/assets are not stored as a frontend specification in this repository; visual token names and final brand typography are not yet formalized. Treat the existing light neutral palette as a starting point, not a final brand contract.

## Phase 9.3 final EventMedia remediation — 2026-12-10

Event and Event Series media editors now retain the server-provided
`EventMedia.revision` and include it on every metadata, ordering and removal
mutation. The API returns a safe `409` when another authorized writer changes
the item; the CRM preserves editor state and shows an actionable refresh message
instead of retrying stale data. Successful reloads replace the saved media
baseline and revision. Permission-loss and late-response guards remain active.

Backend evidence is recorded in the API Events testing register: dedicated
EventMedia concurrency **2/2**, Events suite **307/307**, complete isolated
Django suite **1,981/1,981**, and additive migration `0018` forward/reverse/
reapply verification on disposable PostgreSQL. CRM verification passed
**1,067/1,067**, with application/specification TypeScript checks and the
production build passing. Existing CSS budget warnings remain non-blocking.

The focused OWASP follow-up identified two residual API implementation issues:
optional direct-service revision arguments (EM-001) and pre-commit storage
deletion (EM-002). The API remediation made the service revision argument
mandatory, updated Django Admin to provide the persisted revision, and deferred
EventMedia deletion with transaction.on_commit. The follow-up findings were
incorporated; they do not constitute specialist approval or acceptance. MP4
validation remains framing/signature based rather than full container, codec or
malware analysis. Real S3 integration, browser authorization/privacy/
accessibility UAT, deployment parity and final runtime acceptance remain
release requirements.

## Phase 9.4 functional acceptance — 2026-12-10

Phase 9.4 acceptance used isolated local/test resources, mocked providers and
synthetic test data only. The authoritative workflow matrix below records the
current evidence disposition; deliberately deferred product features remain
out of scope.

| Workflow area | Successful and rejection paths covered | Verification method | Disposition |
|---|---|---|---|
| Events, lifecycle and Event Series | Creation/update contracts, lifecycle validation, publication scheduling, recurrence, location snapshots, authorization and failure-path behavior | Django Events tests, complete Django suite, migration checks | Passed by automated regression evidence; browser/UAT still required |
| Agenda | Item lifecycle, ordering, publication, Event-local schedule handling, ownership and archive/concurrency protections | Django Events tests and PostgreSQL Agenda concurrency evidence | Passed by automated regression evidence; browser workflow and full DST matrix remain release verification |
| Speakers and Sponsorships | Profile/assignment and sponsorship domain validation, permissions and conflict/error handling | Complete Django and Angular suites | Passed by automated regression evidence; browser workflow remains required |
| Venues, Spaces and location snapshots | Lifecycle, parent restrictions, structured location, snapshot preservation and media contracts | Complete Django and Angular suites | Passed by automated regression evidence; browser/privacy UAT remains required |
| Catalogues and taxonomy | Validation, normalized duplicate handling, lifecycle, impact/revision paths and authorization | Complete Django and Angular suites | Passed by automated regression evidence; browser workflow remains required |
| Event/Event Series media | Upload validation, protected access contracts, revision-aware edit/order/remove, stale conflicts and post-commit cleanup | Events suite 307/307, media concurrency 2/2, full Django suite 1,981/1,981, migration 0018 checks | Passed locally; real S3/provider and browser acceptance remain outstanding |
| People, Membership and Staff/Privacy | Shared validation, protected state, permission-aware workflows and draft/conflict handling | Complete Django and Angular suites plus source-level authorization review | Passed by automated regression evidence; synthetic browser/UAT still required |
| Marketing and Historical Imports | Provider-error, validation, import and permission-aware paths using mocked integrations | Complete Django and Angular suites | Passed by automated regression evidence; provider and browser acceptance remains outstanding |
| Cross-module recovery | Validation, authorization, conflict, duplicate-submission, provider/storage failure and stale-response handling | Targeted regression coverage and complete suites | No unexplained automated failures; browser and real-provider evidence outstanding |

### Phase 9.4 verification results

- Complete Django suite: **1,981/1,981 passed** in an isolated disposable
  PostgreSQL test database with local storage and mocked external providers.
- Event suite: **307/307 passed**.
- Agenda PostgreSQL concurrency: **5/5 passed**.
- EventMedia PostgreSQL concurrency: **2/2 passed**.
- Complete Angular suite: **152 test files, 1,067/1,067 passed**.
- Angular application/specification TypeScript checks and production build:
  previously passed for the unchanged implementation; existing CSS budget
  warnings remain non-blocking.
- Playwright smoke suite: **4 tests skipped**, because
  `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` were not configured. Browser execution
  was available, but no authenticated workflow was exercised and no browser
  acceptance is claimed.
- No operational database, live provider, live email recipient or production
  storage was used.

### Phase 9.4 acceptance assessment

Automated functional acceptance is clean for the implemented scope. Final
runtime acceptance remains deferred pending authenticated browser UAT, real or
S3-compatible provider verification, provider-error verification, browser
accessibility/responsive checks, Python 3.13 deployment parity, and migration
deployment sequencing review. Residual MP4 framing-only validation remains a
documented security limitation and is not independently accepted here.

## Phase 9.5 UI, UX and accessibility acceptance — 2026-12-10

The Events Foundation and affected shared CRM implementation were reviewed
against `docs/ui-foundation.md`, the shared component conventions and the
Phase 9 acceptance requirements. The source review found consistent use of
CRM tokens, shared buttons, section headings, state messages, field errors,
drawers, confirmation dialogs and permission-aware action predicates in the
reviewed Events, Agenda, Speakers, Sponsorships, Venues and Spaces workflows.
No confirmed in-scope shared UI, UX or accessibility defect was identified
that could be corrected safely without browser evidence; no implementation
changes were made in this stage.

### UI and accessibility matrix

| Area | Source-level acceptance result | Runtime/browser status |
|---|---|---|
| Design tokens and action hierarchy | Reviewed; affected workflows use shared CRM tokens and semantic button variants | Browser visual confirmation outstanding |
| Page headers, tabs, sections and empty states | Reviewed across Events, Series, Agenda, Speakers, Sponsorships, Venues and Spaces; shared structures are present | Responsive/browser confirmation outstanding |
| Forms, eligibility and shared errors | Shared field errors, invalid state, submission guards, draft/conflict handling and protected-field patterns covered by existing regression tests | Keyboard and browser workflow confirmation outstanding |
| Drawers and dialogs | Shared drawer and confirmation components, pending guards and accessible labels reviewed | Focus trapping/restoration and responsive confirmation outstanding |
| Navigation and permission-aware actions | Source predicates and navigation patterns reviewed; backend remains authoritative | Role-specific browser verification outstanding |
| Agenda programme and editor | Event-local grouping, shared actions, time/day controls and archived/read-only predicates reviewed | Browser visual, keyboard and responsive verification outstanding |
| Media UX | Protected preview, retry, metadata, revision conflicts and permission-loss handling reviewed | Local browser/provider verification outstanding; S3 remains external |
| Responsive layouts | Responsive rules and overflow handling reviewed in source | No viewport browser run was possible without authenticated setup |
| Accessibility | Labels, icon-button names, error associations, focus styles and semantic controls reviewed in source/tests | No formal WCAG conformance claim; browser keyboard/zoom/contrast verification outstanding |

### Verification evidence

- Angular regression suite: **152 test files, 1,067/1,067 passed**.
- Application TypeScript check: **passed**.
- Specification TypeScript check: **passed**.
- Production build: **passed**.
- Playwright discovery: **4 tests in 2 files**.
- Playwright execution: **4 skipped** because
  `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` were not configured. Chromium
  execution was available, but no authenticated browser workflow ran.
- `git diff --check`: passed.
- No credentials, browser storage state, operational data or live provider was
  used.

### Component-style budget disposition

The production build continues to report `anyComponentStyle` warnings for the
shared confirmation dialog and several Events, Speakers, Venues, Sponsors,
Staff, Administration and shell styles. The warnings reflect existing
component-local CSS volume and repeated presentation rules; they do not block
the build or establish a visual defect. They remain maintainability work under
`CRM-PERF-001`/`CRM-MAINT-001` in `docs/FUTURE_ENHANCEMENTS.md`. Budgets were
not increased and styles were not removed solely to suppress warnings.

### Phase 9.5 assessment

Source-level UI, UX and accessibility review plus automated Angular verification
is clean for the reviewed implementation. Authenticated browser acceptance,
responsive visual checks, keyboard-only workflow checks, formal representative
WCAG-oriented verification, permission-aware browser checks, real S3 media UX
and final runtime acceptance remain outstanding release requirements. They are
not reclassified as future enhancements merely because credentials and an
isolated authenticated browser environment were unavailable.
