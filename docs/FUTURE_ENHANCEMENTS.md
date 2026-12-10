# Elevate MK CRM — Future Enhancements

## Purpose

This is the authoritative CRM register for future improvements that are not
part of the current implementation scope. Recording an enhancement does not
authorize its implementation. Each item requires requirements confirmation,
architecture review where applicable, explicit implementation authorization and
its own verification evidence.

This register must not be used to defer confirmed defects, active security
findings or mandatory release acceptance requirements. Those belong in the
hardening register and release documentation.

## Status and priority conventions

Statuses are `Proposed`, `Planned`, `In progress`, `Implemented`, `Verified`,
`Deferred` or `Superseded`. Priorities are `Critical`, `High`, `Medium`, `Low`
or `Unprioritized`.

## Enhancement register

| ID | Title | Category | Priority | Status |
|---|---|---|---|---|
| CRM-E2E-001 | Reliable Playwright execution infrastructure | Testing / Developer experience | High | Proposed |
| CRM-E2E-002 | Events V1 Foundation browser regression suite | Testing / Events | High | Proposed |
| CRM-E2E-003 | Role-specific browser fixtures and safe test data lifecycle | Testing / Security | High | Proposed |
| CRM-ACCESS-001 | Browser accessibility and responsive acceptance coverage | Accessibility / Testing | Medium | Proposed |
| CRM-PERF-001 | Evidence-based CRM performance budget and monitoring | Performance | Medium | Proposed |
| CRM-MAINT-001 | Shared workflow helpers and page-object conventions | Maintainability | Medium | Proposed |
| CRM-DX-001 | Local CRM/API acceptance environment command | Developer experience | Medium | Proposed |
| CRM-FE-001 | Future frontend capability improvements identified by product discovery | Frontend capability | Unprioritized | Proposed |

No entry in this table is approved for implementation merely because it is
listed here.

## CRM-E2E-001 — Reliable Playwright execution infrastructure

**Category:** Testing / Developer experience  
**Priority:** High  
**Status:** Proposed

### Background and current limitation

The CRM already contains a Playwright foundation using Chromium. The current
configuration is in `playwright.config.ts`; authentication is provided by
`e2e/helpers/auth.ts`; smoke tests are in `e2e/`; and CI workflows exist in
`.github/workflows/frontend-validation.yml` and
`.github/workflows/staging-e2e.yml`. Reports, screenshots and traces are
configured by Playwright.

The current authenticated tests require `E2E_ADMIN_EMAIL` and
`E2E_ADMIN_PASSWORD`. When those variables are absent, the four discovered
smoke tests skip. Phase 9.4 confirmed that Playwright itself executed, but all
four tests were skipped and browser acceptance was not established.

### Proposed improvement

Create a repeatable, fail-safe acceptance environment that uses dedicated
synthetic accounts and isolated data rather than real administrator credentials,
member records or production services.

### Proposed scope

- Explicit environment validation with actionable setup errors.
- A deliberate distinction between required acceptance configuration and
  documented optional skips.
- Disposable PostgreSQL test database ownership and deterministic cleanup.
- Repeatable seed data for Events, Series, Agenda, Speakers, Sponsors, Venues,
  Spaces, catalogues, People and Staff capabilities.
- Synthetic staff accounts for Viewer, Manager, Administrator, capability-grant
  and restricted-access scenarios.
- Automated authentication setup and reusable authenticated browser state.
- Role-specific fixtures with state isolation between tests.
- API and CRM server orchestration for local acceptance runs.
- Reusable fixtures, workflow helpers and small page objects where they reduce
  duplication without hiding business assertions.
- Failure screenshots, traces, HTML reports and CI artifact retention.
- CI execution against an explicitly selected isolated environment.
- Clear local setup, teardown and troubleshooting instructions.
- Guards that reject operational URLs, production databases and unapproved
  provider configurations.
- No committed credentials, cookies, tokens or authenticated storage state.

### Dependencies

- API test-environment configuration and disposable database support.
- Safe synthetic staff provisioning.
- Stable CRM/API local execution instructions.
- CI secret management for any staging-only smoke tests.

### Acceptance criteria

- Missing mandatory configuration fails with a clear actionable message.
- A local run can create, use and clean synthetic test state deterministically.
- Tests cannot silently target production or an operational database.
- Role-specific authentication can be selected without copying credentials into
  source files.
- A failed run retains useful screenshots, traces and reports without secrets.
- CI and local execution use the same documented test contract.

### Related documentation

- `README.md`
- `docs/DEPLOYMENT.md`
- `playwright.config.ts`
- `.github/workflows/staging-e2e.yml`
- `e2e/helpers/auth.ts`

### Cross-repository implications

The API must provide isolated test configuration and synthetic data support.
This does not authorize changes to operational infrastructure or provider
systems.

## CRM-E2E-002 — Events V1 Foundation browser regression suite

**Category:** Testing / Events  
**Priority:** High  
**Status:** Proposed

The suite should exercise complete business journeys through the running CRM
and API, not duplicate Angular unit tests or Django endpoint tests. All tests
must use deterministic dates, Event-local timezones, synthetic records and
isolated capabilities.

### Authentication and session scenarios

- Successful staff login.
- Logout and session invalidation.
- Expired-session handling.
- Unauthorized navigation and protected-route redirection.
- Role-specific authentication and capability restrictions.
- Safe authenticated-state reuse and protected-state clearing after revocation.

### Events management scenarios

- Create an in-person Event with a reusable Venue and valid Space.
- Create an online Event and verify location-specific fields.
- Edit with change-aware PATCH, including explicit clearing.
- Verify invalid submissions do not partially modify the Event.
- Publish, unpublish and schedule publication.
- Verify publication eligibility and scheduled revalidation failures.
- Postpone, cancel, complete, archive and restore an Event.
- Permanently delete an eligible unused draft.
- Verify prohibited lifecycle transitions and historical preservation.

### Event Series and recurrence scenarios

- Create weekly, monthly and annual recurring Series.
- Generate occurrences idempotently.
- Preview and apply recurrence changes.
- Preserve customized, completed, cancelled and historical occurrences.
- Verify Event-local recurrence times and DST transitions.
- Exercise controlled future-occurrence updates and generation recovery.

### Agenda scenarios

- Create, edit, reorder and remove Agenda items through the shared confirmation
  dialog.
- Assign an eligible Event Speaker.
- Publish and unpublish an Agenda.
- Verify single-day, overnight and multi-day Event-local date/time presentation.
- Verify schedule boundaries, revision conflicts and permission revocation.
- Confirm archived Events are read-only and restoration re-enables approved
  workflows.

### Speaker and Sponsorship scenarios

- Create and edit Speaker profiles and photographs.
- Assign and remove Speakers from Events and verify Agenda effects.
- Create Sponsors and sponsorship agreements.
- Assign Event and Series recognition.
- Preserve historical recognition and associations.
- Verify duplicate handling, protected data and lifecycle restrictions.

### Venue, Space and location scenarios

- Create and edit Venues and Spaces, including contacts, facilities, layouts and
  capacity validation.
- Manage photographs, ordering, replacement, removal and restoration.
- Verify Venue/Space lifecycle and archive blockers.
- Select reusable locations, create structured one-off locations and online
  locations.
- Verify snapshots are preserved when a reusable Venue changes.
- Preview and apply authorized individual or bulk location refreshes.
- Reject stale refresh revisions and preserve approved overrides.

### Catalogue and taxonomy scenarios

- Create Event categories, tags, facility definitions and layout types.
- Exercise inline creation, normalized duplicate handling and active/inactive
  states.
- Deactivate, reactivate and assign catalogues.
- Verify impact previews, reason/confirmation requirements, revision conflicts
  and preservation of existing associations.

### Media scenarios

- Upload and display Event cover and gallery images.
- Add supported videos and approved external videos.
- Preview and download PDF resources through protected delivery.
- Edit metadata, replace, reorder, remove and restore where supported.
- Verify invalid uploads, preview retry, permission revocation and cleanup.
- Verify mandatory EventMedia `expected_revision`, stale conflict recovery,
  concurrent edits, safe draft preservation and post-commit deletion.
- Retain real S3/provider verification as a separate staging requirement.

## CRM-E2E-003 — Role-specific browser fixtures and safe test data lifecycle

**Category:** Testing / Security  
**Priority:** High  
**Status:** Proposed

### Background

Functional acceptance requires Viewer, Manager, Administrator, individual
capability grant, explicit restriction, revoked-access and unauthorized-user
scenarios. These must not use production accounts or persistent shared records.

### Proposed improvement

Provide reusable role fixtures, synthetic domain factories and deterministic
cleanup with backend-authoritative permissions. Test setup must be able to
revoke access during a workflow and verify that late responses cannot restore
protected state.

### Acceptance criteria

- Every role fixture has least-privilege capabilities documented.
- Unauthorized direct API requests are tested alongside hidden UI actions.
- Restricted fields and drafts are cleared after permission revocation.
- Test data is isolated by run and removed or safely expired afterward.
- No credentials, tokens or sensitive fixture values are committed.

## CRM-ACCESS-001 — Browser accessibility and responsive acceptance coverage

**Category:** Accessibility / Testing  
**Priority:** Medium  
**Status:** Proposed

Add browser-level checks for keyboard navigation, focus restoration, dialogs,
drawers, field-error associations, `aria-invalid`, `aria-describedby`,
permission-aware controls, responsive layouts and horizontal overflow. Keep
these checks focused on established CRM patterns and record any visual or
browser-dependent findings separately from automated component tests.

## CRM-PERF-001 — Evidence-based CRM performance budget and monitoring

**Category:** Performance  
**Priority:** Medium  
**Status:** Proposed

Establish measured budgets for initial and lazy bundles, key directory/detail
workflows, protected media previews and API request counts. Track regressions in
CI using stable synthetic data. Do not optimize by removing required behavior or
introducing unmeasured caching of protected data.

## CRM-MAINT-001 — Shared workflow helpers and page-object conventions

**Category:** Maintainability  
**Priority:** Medium  
**Status:** Proposed

Document a small convention for reusable Playwright workflow helpers and page
objects. Keep assertions close to business outcomes, avoid selectors tied to
visual styling, reuse accessible labels and preserve one owner per workflow
helper. Do not create an abstraction layer that obscures authorization,
validation or lifecycle assertions.

## CRM-DX-001 — Local CRM/API acceptance environment command

**Category:** Developer experience  
**Priority:** Medium  
**Status:** Proposed

Provide a documented, guarded command sequence or orchestration utility for
starting the local API and CRM, preparing isolated test data, running the
appropriate browser project and cleaning up. It must fail closed for
operational URLs and must not install dependencies or browsers implicitly.

## CRM-FE-001 — Future frontend capability improvements identified by product discovery

**Category:** Frontend capability  
**Priority:** Unprioritized  
**Status:** Proposed

Reserve this record for separately approved CRM capabilities that emerge from
product discovery. Each future proposal must define its backend contract,
authorization, privacy, responsive and accessibility requirements before being
promoted to Planned.

## Boundaries and release requirements

This register does not replace the Phase 9 hardening register in
`docs/crm-ui-ux-handover.md`. Browser authorization/privacy/accessibility UAT,
real S3 or provider verification, Python deployment parity, migration rollout
review and final runtime acceptance remain release requirements until explicitly
verified. They must not be reclassified as Deferred enhancements merely because
the current local environment cannot exercise them.

The current Playwright evidence is: four tests discovered in two files; browser
execution was available during Phase 9.4; all four tests skipped because
`E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` were not configured. This is not
browser acceptance.
