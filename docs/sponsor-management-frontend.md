# Sponsor Management V1 — Frontend Technical Documentation

Status: Implemented frontend reference; runtime behavior is based on the current
CRM source. Automated validation evidence is recorded where available and is
not rerun by this documentation change.

## Contents

- [1. Overview](#1-overview)
- [2. Frontend architecture](#2-frontend-architecture)
- [3. Routing and navigation](#3-routing-and-navigation)
- [4. Frontend domain representation](#4-frontend-domain-representation)
- [5. API integration](#5-api-integration)
- [6. Sponsor Management workflows](#6-sponsor-management-workflows)
- [7. Financial presentation](#7-financial-presentation)
- [8. Event and Event Series integration](#8-event-and-event-series-integration)
- [9. Shared CRM UI components](#9-shared-crm-ui-components)
- [10. State management and data consistency](#10-state-management-and-data-consistency)
- [11. Security and privacy](#11-security-and-privacy)
- [12. Testing](#12-testing)
- [13. Maintenance and extension guidelines](#13-maintenance-and-extension-guidelines)
- [14. Known limitations and deferred work](#14-known-limitations-and-deferred-work)
- [15. Related documentation](#15-related-documentation)

## 1. Overview

Sponsor Management V1 is the staff CRM surface for Sponsor identity, lifecycle,
sponsorship agreements, fulfilment, protected branding and documents, public
recognition controls, historical recognition and reporting. The CRM is an
Angular client of the Elevate MK Django API. It does not own commercial,
recognition, authorization or financial business rules.

The CRM uses **Sponsorship agreement** as the staff-facing term. The internal
technical identifier `SponsorshipArrangement`, API route segments and response
properties remain unchanged for compatibility. See
[`sponsor-management-terminology.md`](sponsor-management-terminology.md).

The CRM boundary is separate from the API, mobile application and Community
application. Mobile and Community presentation of public recognition is outside
this repository's V1 scope.

## 2. Frontend architecture

The feature is implemented under `src/app/features/sponsors/`, with API types
and HTTP integration under `src/app/core/sponsors/`. Components use standalone
Angular imports, external HTML/CSS files and signals for local view state.

Key feature components include:

| Responsibility | Source |
| --- | --- |
| Workspace shell and tabs | `src/app/features/sponsors/sponsor-management-workspace.component.*` |
| Dashboard and reporting | `sponsor-dashboard-page.component.*`, `src/app/core/sponsors/sponsor-dashboard.service.ts` |
| Sponsor directory, write and detail | `sponsors-page.component.*`, `sponsor-write-page.component.*`, `sponsor-detail-page.component.*` |
| Agreement directory, write and detail | `sponsorship-arrangements-page.component.*`, `sponsorship-arrangement-write-page.component.*`, `sponsorship-arrangement-detail-page.component.*` |
| Historical recognition | `historical-recognitions-page.component.*` |
| Event contextual sponsorships | `src/app/features/events/event-sponsorship-section.component.*` |
| Activity presentation | `sponsor-activity-presentation.*`, `arrangement-activity-presentation.*` |
| Contextual agreement navigation | `arrangement-navigation-context.*` |

The core dependency direction is:

```mermaid
flowchart LR
  Routes --> Pages
  Pages --> SponsorsService
  Pages --> SharedUI
  SponsorsService --> API[Django API]
  Auth[StaffAccessService / capabilityGuard] --> Routes
  Auth --> Pages
  API --> Projections[role-aware projections]
```

Pages compose shared UI and call `SponsorsService`; they do not duplicate
backend eligibility or calculate authoritative financial or recognition state.

## 3. Routing and navigation

The routes are registered in `src/app/app.routes.ts` inside the Sponsor
Management workspace:

| CRM route | Purpose | Route capability |
| --- | --- | --- |
| `/sponsors/dashboard` | Dashboard | `EVENTS_READ` |
| `/sponsors` | Sponsor directory | `EVENTS_READ` |
| `/sponsors/new` | Create Sponsor | `EVENTS_READ` |
| `/sponsors/:id` | Sponsor profile | `EVENTS_READ` |
| `/sponsors/:id/edit` | Edit Sponsor | `EVENTS_READ` |
| `/sponsorship-arrangements` | Agreement directory | `EVENTS_READ` |
| `/sponsorship-arrangements/new` | Create agreement | `EVENTS_READ` at route level; mutation remains backend-authoritative |
| `/sponsorship-arrangements/:id` | Agreement detail | `EVENTS_READ` |
| `/sponsorship-arrangements/:id/edit` | Edit draft agreement | `EVENTS_READ` at route level |
| `/historical-sponsor-recognitions` | Historical recognition directory | `EVENTS_READ` |

Event and Event Series pages open the agreement write/detail routes with query
parameters such as `event_id`, `event_series_id`, `return_context` and the
validated parent identifiers. `arrangement-navigation-context.ts` accepts only
positive numeric IDs and known context kinds. It supports return destinations
for Event sponsorships, Event Series sponsorships and Sponsor profiles, with a
safe agreement-directory fallback. Nested Event Series occurrence context is
preserved through the individual Event and agreement pages.

The route names retain `sponsorship-arrangements` because Angular routes and
query parameters are technical compatibility contracts. Visible labels use
“agreements”. Refresh and direct URLs retain the current route; missing or
invalid context falls back safely rather than redirecting to an arbitrary URL.

## 4. Frontend domain representation

`src/app/core/sponsors/sponsors.types.ts` represents API projections, including
`Sponsor`, `SponsorshipArrangement`, `ContextualRecognition`,
`HistoricalRecognition`, activity records, child records and document records.

- Sponsor identity contains individual or organisation fields, type, display
  name, location, lifecycle and revision. Classification is a backend-derived
  display value such as Current, Upcoming, Former or Prospective.
- Sponsor archival is a lifecycle state. The CRM hides controls that create or
  edit new commercial records when the backend projection says the Sponsor is
  archived, while retaining historical read access subject to authorization.
- An agreement has one scope: Event, Event Series or organisation-wide. Its
  persisted workflow values are represented separately from derived effective
  status (`DRAFT`, `CONFIRMED`, `TERMINATED`, `CANCELLED` versus Scheduled,
  Active and Ended).
- Contribution type is Financial, Non-financial or Mixed. Payment status and
  overdue indicators are API projections, not Angular calculations.
- Branding and agreement documents are protected media projections. Historical
  recognition uses preserved historical identity/branding references and does
  not silently substitute current Sponsor branding.
- Recognition state is distinct from commercial status and public visibility.
  The UI presents Private, Authorised, Hidden, Excluded and related states from
  backend fields and available actions.
- Renewal lineage is represented as verified predecessor/successor summaries;
  the CRM does not infer lineage from matching names, dates or amounts.
- Activity records are safe projections. Presentation helpers map persisted
  operation identifiers to icons, labels, reasons, context and status badges.

## 5. API integration

`src/app/core/sponsors/sponsors.service.ts` owns Sponsor Management HTTP calls.
The API base URL is injected through `API_CONFIG`.

### Endpoint inventory

| Service operation | HTTP request |
| --- | --- |
| `list`, `get`, `create`, `update` | `/api/v1/sponsors/` and `/api/v1/sponsors/{id}/` |
| `dashboard` | `/api/v1/sponsors/dashboard/` |
| `activity` | `/api/v1/sponsors/{id}/activity/` |
| `changeLifecycle` | `/api/v1/sponsors/{id}/lifecycle/` |
| `branding`, upload/update/remove branding | `/api/v1/sponsors/{id}/branding/...` |
| `arrangements`, `arrangement`, create/update | `/api/v1/sponsors/arrangements/...` |
| confirm/amend/lifecycle/renew | `/api/v1/sponsors/arrangements/{id}/confirm/`, `amend/`, `lifecycle/`, `renew/` |
| recognition authorise/withdraw | `/api/v1/sponsors/arrangements/{id}/public-recognition/authorize/` and `withdraw/` |
| contributions/commitments/documents | nested under `/api/v1/sponsors/arrangements/{id}/...` |
| arrangement activity | `/api/v1/sponsors/arrangements/{id}/activity/` |
| Event contextual sponsorships | `/api/v1/events/{id}/sponsorships/` |
| Event Series contextual sponsorships | `/api/v1/event-series/{id}/sponsorships/` |
| Event hiding/restoration | `/api/v1/events/{event_id}/sponsorship-arrangements/{arrangement_id}/suppression/...` |
| inherited exclusion/reinstatement | `/api/v1/events/{event_id}/sponsorship-arrangements/{arrangement_id}/exclusion/...` |
| historical recognition | `/api/v1/historical-sponsor-recognitions/...` |

The authoritative backend route and permission reference is
[`elevate-mk-api/docs/API.md`](../../elevate-mk-api/docs/API.md). This document
intentionally records integration responsibilities rather than duplicating all
serializer fields.

List responses use `PaginatedResponse<T>` with page, page size, count, next,
previous and results. Search/filter query parameters are passed through by the
directory pages. Mutation payloads carry expected revisions where required.
Responses are treated as authoritative and are used to replace or refresh the
affected detail, directory, activity and contextual sponsorship state.

HTTP validation errors are parsed by
`src/app/core/http/api-validation.ts`. Unmapped field errors become safe
form-level messages. Feature handlers preserve entered values, clear busy state
on all terminal paths and use action-specific toasts. Revision conflicts keep
the dialog/drawer open and offer reload/reconfirmation behavior where provided
by the feature.

## 6. Sponsor Management workflows

Sponsor and agreement writes use reactive forms, shared controls and the fixed
`app-crm-drawer` footer. Confirmation actions use
`app-confirmation-dialog`. Required reasons reject blank and whitespace-only
input; invalid or unchanged mutations keep the primary action disabled.

| Workflow | Frontend behavior |
| --- | --- |
| Sponsor creation/editing | `sponsor-write-page` builds a payload from changed/allowed fields and refreshes the detail or directory after success. |
| Archive/restore | `sponsor-detail-page` opens a reasoned confirmation dialog; archive uses `archive`, restore uses `archive-restore`; backend eligibility remains authoritative. |
| Agreement creation/editing | `sponsorship-arrangement-write-page` uses agreement scope, contribution type, dates, amounts and contextual query parameters. |
| Confirmation | Agreement detail invokes the protected confirm endpoint with the current revision. |
| Amendment | The amendment drawer groups agreement, financial and period fields, requires a reason, and submits through the projected footer. |
| Renewal | The renewal drawer creates a separate Draft, defaults only UI conveniences, resets received amount and recognition display, and retains source context. |
| Termination/cancellation | Shared compact summaries show permitted financial values; reasoned destructive confirmation preserves obligations and history. |
| Contributions/commitments | Child drawers use parent/child revision payloads and refresh the child collection and activity. |
| Branding/documents | Shared media pickers and protected access/preview routes handle upload, replacement, metadata and removal without exposing storage keys. |
| Recognition/historical workflows | Dedicated dialogs distinguish authorisation, withdrawal, hiding, exclusion and historical correction. |

Successful mutations close the active drawer/dialog only after the API
response, show an operation-specific notification, and refresh authoritative
data. Failures leave the form open, preserve values and expose safe validation
or form-level errors.

## 7. Financial presentation

`src/app/shared/ui/crm-currency-format.ts` provides `formatGbp()`, used for
authorised GBP values with thousands separators and two decimal places. API
decimal strings are not converted through JavaScript floating-point arithmetic
for display decisions.

Financial, non-financial and mixed agreements are presented differently:

- Financial agreements show agreed, received and outstanding values where the
  private projection permits them.
- Non-financial agreements show contribution/fulfilment information and do not
  present cash amounts as applicable.
- Mixed agreements can show both financial values and non-financial child
  contributions.

Payment due dates, payment status, overdue indicators, dashboard totals and
reporting-period semantics come from the backend projection. Received amount
is cumulative; it is not a payment transaction ledger and is not a
period-specific income measure. Termination or cancellation does not erase
existing financial obligations. Viewer projections redact restricted values.

## 8. Event and Event Series integration

`event-sponsorship-section.component.*` consumes contextual recognition
projections and renders every returned direct or inherited commercial source.
The same Sponsor may therefore appear in multiple rows when direct Event and
inherited Event Series agreements overlap. Public recognition is deduplicated
by Sponsor by the backend, while source-specific actions remain independent.

- Direct Event agreements apply to that Event only.
- Event Series agreements can be inherited by eligible Events.
- Organisation-wide agreements do not automatically become Event sponsorships.
- Recognition authorisation is separate from the existence of a commercial
  relationship and from Event publication.
- Hide/restore is source-specific recognition control for an Event.
- Exclusion/reinstatement applies to inherited Event Series relationships and
  is distinct from hiding recognition.
- Completion uses backend historical capture and preserves independent source
  references; the CRM displays the resulting historical recognition directory.

The Event and Event Series detail pages pass validated return context to
agreement routes. This preserves Series → Occurrences → Event → Sponsorships →
Agreement navigation and restores the originating tab when returning.

## 9. Shared CRM UI components

Sponsorship arrangement create/edit workflows use the shared API validation
parser and control-error application foundation. Field aliases remain defined
at the form boundary, form-level messages retain unmapped or non-field errors,
and drafts remain in place after validation or revision-conflict responses.
This Increment 2 migration does not change Sponsor or Sponsorship Arrangement
API contracts or authorization rules. Automated Increment 2 validation remains
deferred until final hardening. No independent Increment 2 specialist findings
were recorded in the available repository evidence; specialist approval is not
claimed.

| Pattern/component | Location and use |
| --- | --- |
| Fixed drawer | `src/app/shared/ui/crm-drawer.component.*`; fixed header/content/footer, scroll isolation, dirty-state protection and projected `drawerFooter`. |
| Confirmation dialog | `src/app/shared/ui/confirmation-dialog.component.ts`; compact context, required reasons, date/time controls, focus management, scroll lock and action-specific icons. |
| Action menus | `src/app/shared/ui/crm-action-menu.directive.*`; shared toggle, outside click, Escape, focus and cleanup behavior. |
| Clickable tables | `crm-clickable-row.directive.*`; keyboard-accessible row navigation without hijacking interactive cells. |
| Inputs | `crm-date-picker`, `crm-currency-input`, `crm-select`, `country-selector`. |
| Presentation | `formatGbp`, `status-badge`, `state-message`, `detail-list`. |
| Activity | `audit-timeline`, `audit-presentation`, `audit-actor-presentation`, plus Sponsor-specific presentation helpers. |
| Media | `media-file-picker`, `selected-file-preview`, `document-preview`. |
| Feedback | `toast.service` and `toast-container`. |

New Sponsor workflows should use these components rather than creating page-
specific drawers, confirmation lifecycles, currency formatting or status
mapping. Existing legacy inline components outside this feature are not
automatically converted by this documentation.

## 10. State management and data consistency

Feature pages use signals for loading, errors, active records, mutation state,
dialog/drawer state and capability-dependent projections. API subscriptions
clear loading/busy state on success and failure. Request version checks and
capability checks prevent stale responses from repopulating state after
navigation or access loss.

The common mutation pattern is:

```mermaid
sequenceDiagram
  participant Staff
  participant Form
  participant API
  participant View
  Staff->>Form: Enter valid values and confirm
  Form->>Form: Guard busy, reason and revision
  Form->>API: Submit one protected mutation
  API-->>Form: Authoritative success or safe error
  alt success
    Form->>View: Close and refresh affected projections
  else failure
    Form->>Staff: Preserve values, show inline/toast error
  end
```

Duplicate submissions are prevented by busy state. A 401/403 or capability
loss clears protected state and prevents further mutation controls. A conflict
does not silently retry a mutation; the latest record must be retrieved and
the staff member must reconfirm.

## 11. Security and privacy

The route guard checks `EVENTS_READ`; feature mutation visibility additionally
uses the backend capability projection from `StaffAccessService` and the
authenticated staff roles. Current source code explicitly uses capabilities
such as `EVENTS_READ`, `EVENTS_EDIT`, `EVENTS_SERIES_MANAGE` and the relevant
privacy/media capabilities. The frontend is advisory: Django authorization,
record scope, revision checks and projection redaction are authoritative.

CRM Admin, Manager and Viewer behavior is represented by backend projections
and capability/role checks. In particular:

- Viewers receive read-only projections and do not receive commercial amounts,
  private agreement terms or protected documents where the API redacts them.
- Branding and documents are accessed through parent-scoped protected routes;
  current branding reads are active-only, while historical recognition uses
  preserved historical evidence.
- Financial fields, agreement summaries, reasons and audit values are shown
  only when present in the authorized projection.
- Activity timelines use allowlisted presentation metadata and safe actor
  fallbacks; raw audit payloads, storage keys and restricted personal data are
  not rendered.
- Public recognition visibility remains subject to backend authorization,
  Event publication, lifecycle, suppression/exclusion and historical rules.

Late responses are rejected when the capability projection no longer grants
access. Hidden buttons are not a security boundary and must never be treated as
one.

## 12. Testing

Relevant tests are colocated with services, shared UI components and feature
components. Examples include:

- `src/app/core/sponsors/sponsors.service.spec.ts`
- `src/app/features/sponsors/*spec.ts`
- `src/app/features/events/event-sponsorship-section.component.spec.ts`
- `src/app/features/sponsors/arrangement-navigation-context.spec.ts`
- `src/app/shared/ui/confirmation-dialog.component.spec.ts`
- `src/app/shared/ui/crm-drawer.component.spec.ts`
- `src/app/shared/ui/crm-action-menu.directive.spec.ts`
- `src/app/shared/ui/crm-clickable-row.directive.spec.ts`
- `src/app/shared/ui/audit-timeline.component.spec.ts`

The repository scripts are:

```text
npm run test:config
npx tsc --noEmit -p tsconfig.app.json
npx tsc --noEmit -p tsconfig.spec.json
npm run build
npm test
npm run e2e
```

The latest recorded CRM regression evidence available to this documentation
effort reports 147 test files and 1,016 passing tests. This number is recorded
evidence, not a new execution by the documentation task. No browser/e2e result
is claimed here unless separately recorded by the release hardening report.

## 13. Maintenance and extension guidelines

1. Confirm the backend contract and capability projection before adding a
   control.
2. Add API types and methods in `core/sponsors`, then keep feature components
   focused on presentation and workflow orchestration.
3. Reuse `crm-drawer`, `confirmation-dialog`, shared controls, `formatGbp`,
   `status-badge`, activity presentation and `crm-clickable-row`.
4. Carry current revisions into every protected mutation and refresh from the
   authoritative response.
5. Preserve agreement terminology in visible strings while retaining internal
   `arrangement` identifiers.
6. Add tests for authorization, privacy, stale revisions, error recovery,
   duplicate submission and contextual navigation.
7. Do not infer recognition, financial totals, lineage or eligibility from
   partially loaded frontend state.

## 14. Known limitations and deferred work

- Browser/e2e and manual UAT evidence must be reported separately from unit and
  component tests; this document does not claim those scenarios are complete.
- Mobile and Community public Sponsor-recognition presentation is outside this
  CRM V1 scope.
- Agreement packages/tiers, sales pipelines, payment transaction ledgers,
  automated reminders and Sponsor-to-Person identity linking remain deferred
  product scope unless separately approved.
- Legacy audit rows may lack the structured before/after values now captured by
  newer writes. The UI preserves that limitation rather than reconstructing
  history.
- Automatic/scheduled Event completion is distinct from the implemented manual
  completion and historical capture workflow.

## 15. Related documentation

- [Sponsor Management terminology](sponsor-management-terminology.md)
- [CRM UI foundation](ui-foundation.md)
- [Events frontend documentation](events-frontend.md)
- [CRM GDPR guide](GDPR.md)
- [Backend Sponsor Management documentation](../../elevate-mk-api/docs/SPONSOR_MANAGEMENT.md)
- [Backend API documentation](../../elevate-mk-api/docs/API.md)
- [Backend authorization rules](../../elevate-mk-api/docs/AUTHORIZATION.md)
