# CRM visual foundation

## H6/H7 permission-aware action visibility

The application-wide action visibility correction is implemented in the current
CRM source and covered by the supplied H7 frontend baseline. Detail headers,
row actions, section action groups, and projected menus must hide their trigger,
panel, separators, and layout space when no effective-capability-authorized and
lifecycle-applicable action exists. Authorized read-only View actions remain
available. Open menus must close when capability or lifecycle changes remove the
last action. This is a presentation/exposure rule; backend authorization remains
authoritative.

This foundation establishes shared presentation only. Routes, API models, permission checks,
feature state, and workflows remain owned by their existing implementations.

## Files and tokens

`src/styles.scss` loads `styles/_tokens.scss`, `styles/_fonts.scss`, and
`styles/_patterns.scss` once.
Tokens use the `--crm-` prefix: semantic workspace/surface/border/text/action colours,
paired feedback foregrounds and surfaces, focus and overlay, spacing (4–48px),
three corner radii plus pill, two elevations, control heights, content widths,
typography, and dialog stacking order. Feedback colours always accompany
text; colour alone must not communicate status.

Manrope is the global application font, self-hosted with `font-display: swap`.
The Latin variable subset is preloaded; Latin Extended loads on demand. Assets,
source URLs, and the licence live in `public/fonts/manrope/`. Typography weights
are 400 (`normal`), 500 (`emphasis`), 600 (`medium`, labels/controls/buttons), and
700 (`bold`, headings). Native form elements inherit the application font.

`styles/_breakpoints.scss` exports `compact` (680px), `medium` (900px), and `wide`
(1200px), expressed in rem. Import it with SCSS `@use` relative to the consuming
file. These are a vocabulary for deliberate future migration; existing feature
breakpoints have not been replaced. The shared detail list retains its 680px threshold.

## Central theme maintenance

The authoritative design tokens live in `src/styles/_tokens.scss`, loaded once
through `src/styles.scss`. Shared component variants live in
`src/styles/_patterns.scss`; confirmation-dialog-specific states remain owned by
`src/app/shared/ui/confirmation-dialog.component.ts`. Feature styles may define
layout, responsive structure and genuinely unique presentation, but they must
consume the `--crm-` tokens for colours, typography, spacing, radii and shadows.

To change the CRM colour scheme, update the semantic token in
`src/styles/_tokens.scss` and review all consumers of that token. Do not replace
the token with per-feature hex values, add a parallel theme file, or change a
button's colour locally to obtain a particular visual result. The brand accent,
teal workflow action, success, warning, destructive/error, informational,
surface, text, border, focus, overlay and state-surface tokens are the supported
semantic palette.

The authentication shell intentionally retains its own constrained visual
variables while it is isolated from the authenticated CRM shell. Dark-shell
foreground and navigation contrast values are also a documented shell-specific
exception. These exceptions must not be copied into ordinary feature screens.

## Opt-in patterns

- Buttons: `crm-button` plus `crm-button--brand`, `--primary`,
  `--secondary`, `--quiet`, or `--destructive`. Use actual buttons for actions
  and links for navigation.
- Fields: `crm-field`, `crm-label`, `crm-control` on native input/select/textarea,
  `crm-choice` and `crm-check` for labelled native checkboxes and radios.
- Support: `crm-help`, `crm-error`, `crm-actions` (optional `crm-actions--end`).
  Associate labels and help/errors using native labels and `aria-describedby`;
  expose invalid state with `aria-invalid` using existing validation state.
- Pending: `crm-pending` or `aria-busy="true"` on a styled button changes the cursor.
  Keep meaningful pending copy, native `disabled`, and existing submission guards.
  CSS and `aria-disabled` do not prevent actions or disable links by themselves.
- Supporting UI: `crm-chip`, `crm-table-wrap`/`crm-table`, `crm-pagination`, and
  `crm-banner` (informational by default; `--success`, `--warning`, `--error`).
  Consumers retain table headers/captions and pagination labels. Responsive row
  stacking, column widths, and data loading remain screen-specific.
- Use `role="alert"` only for urgent feedback; use a polite live region for routine
  asynchronous status. Banner classes do not create announcement behavior.
- `crm-focusable` gives links, interactive chips, or scroll regions the shared
  focus ring; it does not make static elements interactive or focusable.

## Semantic action hierarchy

Use the shared button classes and tokens according to the business meaning of the
action. Do not add feature-local colours or duplicate button rules.

| Meaning | Standard treatment | Examples |
| --- | --- | --- |
| Create a new record or protection | Yellow `crm-button--brand` | Add person, Place legal hold |
| Continue an existing-record workflow or save/update | Teal `crm-button--primary` | Search, Request release, Save changes |
| Secondary, search, filter, close or dialog cancellation | Neutral `crm-button--secondary` or `crm-button--quiet` | Retry, Cancel, Back |
| Existing-record workflow or positive governance decision | Teal `crm-button--primary` | Approve, Grant access, Restore access, Remove restriction |
| Sensitive action requiring caution | Amber `crm-button` with the caution confirmation variant | Direct superuser release, Suspend, Restrict |
| Negative, restrictive or destructive operation | Red `crm-button--destructive` or destructive confirmation variant | Reject, Revoke, Cancel an existing request |
| Navigation | Text link or chevron | Back navigation, selectable table rows |

Cancellation of a dialog is a neutral close action; cancellation of an existing
governance request is a red, audited operation. A successful rejection,
revocation, restriction or cancellation is still a successful operation for
notification purposes.

## Workflow interaction standard

### Permission-aware action visibility

Every action menu, action group, and contextual action container must be
rendered only when at least one action is both authorized by the effective
capabilities and applicable to the record's current lifecycle state. Consumers
must evaluate their existing capability and lifecycle predicates; role names
must not be used as a substitute for effective authorization.

When no action remains, omit the trigger, menu/panel, separators, and their
layout space. A read-only View or navigation action remains available when the
backend-authorized projection provides it. If capability or record state
changes while a menu is open, close the menu and remove it when the available
action set becomes empty. Backend authorization remains authoritative; this is
an interaction and exposure rule, not a client-side permission system.

Use this convention for detail headers, table rows, section action groups and
projected menus. Shared menu infrastructure should accept or derive the
already-filtered action set where available; feature consumers with projected
markup must apply the same zero/one/many action rule without leaving empty
containers.

Selectable directories use semantic tables with keyboard-operable rows, visible
focus, a clear accessible row label and a single chevron navigation affordance.
Selecting a row opens a read-only or editable detail view appropriate to the
resource. Detail views retain human-readable status badges, target summaries,
required reasons, server-authorized actions and historical state presentation.

Governed actions use the shared confirmation dialog. The dialog must identify the
target and requested change, explain the consequence accurately, label required
reasons specifically, use the semantic action variant, prevent duplicate
submissions, and expose busy/error states accessibly. Successful operations wait
for the authoritative response, close the dialog, refresh affected state and
show exactly one toast. Pending proposals must be described as awaiting approval;
they must not be described as applied.

Status must be communicated by text and accessible semantics as well as colour.
Use the existing status badge component or shared badge classes for allowed,
pending, restricted, suspended, revoked, rejected, cancelled and unavailable
states. Historical views are read-only and must use recorded actors, timestamps,
reasons and outcomes rather than current live state.

The same standard applies to People, Marketing, Campaigns, Moderation, Privacy
Administration and Legal Holds. A business-specific exception is permitted only
when the action meaning requires it and the exception is documented near the
feature. Larger inconsistencies or redesign needs should be recorded for
stakeholder review rather than addressed through local styling shortcuts.

## CRM-wide partial-update and protected-field standard

This is the default development standard for every CRM create/edit workflow that
uses a partial update or sends an update-like payload. The API remains the
authoritative owner of authorization, validation, lifecycle, concurrency and
data preservation; client-side omission and field filtering are safety measures,
not an alternative permission system.

### Payload construction

- Treat `PATCH` as a partial contract: an omitted field is unchanged unless the
  API contract explicitly defines another meaning. Do not send a complete form
  object, response DTO, or spread of unknown properties as an update payload.
- Build each request from an explicit allowlist of fields writable by that
  workflow. Keep identifiers, timestamps, audit metadata, derived projections,
  lifecycle-managed values, snapshots, storage/provider values and other
  server-managed fields out of client writes.
- Preserve the distinction between omission and explicit clearing. Omit an
  optional field when the user has not changed it and omission preserves the
  existing value; send `null`, an empty string, an empty collection or another
  clear value only when the API contract and UI action explicitly mean clear.
- Do not round-trip protected or unavailable response fields merely because they
  were present in a loaded record. Unknown, legacy and response-only fields must
  remain excluded from the next write.

### Capability and privacy boundaries

- Construct capability-sensitive fields only when the current effective
  capability permits the operation. On capability loss, remove protected draft
  state, stop or invalidate protected reads, and ignore late responses that no
  longer satisfy the current capability state.
- A hidden or omitted field is not authorization. The API must reject an
  unauthorized write and apply its own preservation/clearing rules. The CRM
  must present the authoritative `401`, `403`, `404` or `409` outcome without
  retrying through a weaker path or silently changing the requested operation.
- For protected values that may be omitted by a less-privileged partial update,
  document the backend preservation rule near the feature. A privileged clear
  must be an explicit, authorized action rather than an incidental consequence
  of a form reload or unrelated edit.

### Submission and response handling

- Prevent duplicate submissions, keep the authoritative request pending state,
  and apply confirmation, reason, expected-version/revision or impact-token
  requirements where the API contract requires them.
- On success, treat the returned resource or an authoritative refresh as the
  source of truth. Do not infer server-generated fields locally or report
  success before the response is accepted.
- On failure, retain safe user input where appropriate, show contextual
  validation/authorization feedback, and avoid exposing raw payloads, tokens,
  restricted values or internal error details in toasts or logs.

### Verified source conventions

The current source provides these implementation references for the standard:

- `src/app/core/events/events.service.ts` types Event and Event Series updates
  as `Partial<...>` PATCH requests; `event-location-contract.ts` emits only
  controlled location fields, omits an empty reusable-location details override,
  and never emits `venue_snapshot`.
- `src/app/core/venues/venue-payload.ts` uses `buildVenuePayload` and
  `buildSpacePayload` to allowlist writable fields and omit capability-protected
  Venue/Space fields when the relevant capability is absent.
- `src/app/core/catalogue/catalogue.service.ts` accepts partial catalogue
  updates and appends only the explicit mutation metadata required by the API
  contract.
- `docs/people-domain-frontend.md` records that Person edits are limited to
  Person-owned fields and that backend `401`, `403`, `404` and `409` responses
  remain authoritative.

These references are source-inspected conventions, not a claim that every
existing CRM workflow has already been migrated to this standard. New or
materially changed workflows must document any intentional exception beside
their feature contract and add proportionate authorization, preservation and
failure-path coverage before being described as verified.

## Form submission eligibility standard

Every form, drawer and dialog submission control must use genuine disabled
semantics until the operation is eligible. Eligibility combines valid and
settled Angular form state (`valid` and not `pending`) with permission,
dependency, conflict and in-flight guards. Optional empty fields remain valid.
Create flows may enable immediately when prepopulated values are valid; they
must not require artificial interaction.

Edit flows must compare normalized writable values with the saved baseline and
disable Save when no meaningful authorized change exists. Do not use `dirty` as
the sole change detector, and do not apply edit diff rules to POST commands,
confirmation actions or other domain-specific operations. Keep a defensive
eligibility guard in the submit handler for keyboard, native and programmatic
submission paths.

Server validation must continue to use the shared error parser and field error
state so correcting a field re-enables submission without clearing unrelated
errors. Transient failures must leave a recoverable draft. Permission loss,
stale revisions and unavailable dependent data must invalidate protected
submission state. Domain-specific exceptions are allowed for command workflows
only when their preconditions and user-facing blocker are documented near the
feature; a disabled button must not be the only explanation.

The standard CRM Contact creation workflow requires valid first name, last name,
and email values before submission. The shared People form applies the same
eligibility rule in the People directory and integrated Event Contact drawer;
Member creation retains its separate Membership-specific fields and contract.

### Coverage reconciliation and intentional exceptions

The accepted Change-Aware PATCH review covered the following CRM areas:

| Area | Current treatment | Status |
| --- | --- | --- |
| Events and Event Series | Existing partial update services and the shared location contract; location snapshots and protected projections remain server-owned. Taxonomy, publication, media, lifecycle and recovery operations use their dedicated command contracts. | Implemented / Verified by the accepted H6 evidence |
| Venues and Spaces | `buildVenueUpdatePayload` and `buildSpaceUpdatePayload` compare against the loaded baseline, allowlist writable fields, omit capability-protected fields, and suppress no-op PATCH requests. | Implemented / Verified by the accepted CRM regression and build evidence |
| People | `buildPersonUpdatePayload` limits edits to Person-owned fields, distinguishes unchanged values from explicit clears, and suppresses no-op PATCH requests. | Implemented / Verified by the accepted CRM regression and build evidence |
| Staff Management | Account and invitation workflows were accounted for; invitation, role, access and lifecycle operations remain specialized governed workflows rather than generic record PATCHes. | Reviewed; command-specific contracts retained |
| Privacy Administration | Permission, role-default, proposal and governance changes retain confirmation, reason, authorization and audit contracts; they are not converted to generic partial updates. | Reviewed; specialized domain commands retained |
| Marketing | Campaign updates and archive/restore actions retain their existing partial-update and domain-command boundaries. | Reviewed; existing contracts retained |
| Catalogue management | Facility, facility-category and layout-type edits use explicit partial payloads; lifecycle, impact-preview and bulk-assignment operations retain their command, revision and impact-token contracts. | Reviewed; existing contracts retained |

The following workflows are intentionally not generic field PATCHes: lifecycle
transitions, archive/restore, publication and recovery, media replacement,
taxonomy or catalogue mutations that require impact tokens, bulk facility
assignment, permission/governance changes, and other operations whose meaning
depends on confirmation, reason, expected version or server-side impact. These
commands must continue to use their dedicated endpoint contracts and must not
be reduced to form-diff payloads. The inventory records review coverage; it
does not claim that every legacy workflow has been migrated beyond the source
and regression evidence listed above.

Security evidence limitation: the final OWASP review found no source-level
High, Critical or Medium vulnerability in this PATCH strategy. Events-specific
authorization-denial and failure-audit runtime evidence remains **Unverified**
and is tracked in `elevate-mk-api/docs/EVENTS_TESTING.md`; this is a follow-up
evidence item, not a finding that the accepted implementation bypasses backend
authorization or audit controls.

## Page headings

The shell and feature intro/action rows repeat a heading/action arrangement.
Use a CSS pattern, without a new component or page-title service:

```html
<header class="crm-page-heading">
  <div class="crm-page-heading__copy">
    <h1 class="crm-page-heading__title">Page title</h1>
    <p class="crm-page-heading__description">Optional supporting copy.</p>
  </div>
  <div class="crm-actions"><!-- Existing role-aware actions --></div>
</header>
```

Choose the heading level appropriate to the page hierarchy. `crm-page` provides
an optional centred maximum width. No existing feature page adopts this yet.

## Shared components and migration boundaries

The five existing shared UI components consume tokens and preserve their
established contracts. Confirmation uses Cancel-first initial focus for destructive
confirmations and confirm-first focus for ordinary actions, with Escape and
backdrop cancellation and busy guards. Destructive confirmation actions use the
shared trash icon by default; callers may provide a different icon only when the
operation's meaning requires it. Confirmation message emphasis is rendered from
text-bound message parts, never interpolated markup. Focus wraps within its two enabled buttons;
the container holds focus while busy. Closing or destroying the dialog restores
the connected opener. IDs are unique per instance. This is the current single-modal
pattern, not a framework for stacked dialogs or arbitrary projected controls.

Migration boundaries cover shell/navigation and feature screens. Remove superseded
local styling as each pattern is adopted; do not apply broad global overrides or
import the emitted patterns into every component. Authentication surfaces, shell
gradients/blur, feature-specific inline confirmations, and mobile navigation focus
management are intentionally deferred. Shared surface changes and the neutral
workspace background are the only immediate visual effects outside the dialog.

Focused dialog behavior specs accompany the shared component. Do not run tests unless requested.
Validate implementation with `npm run build` and `git diff --check`.

## Shared editing drawer

`CrmDrawerComponent` extracts the Add Person modal layout for Add Person, Edit
Person, and Professional Profile. Render it conditionally while open and project
the feature form into it. Supply `title`, `description`, `busy`, and `dirty`;
handle `closed` by removing it. Feature Cancel buttons call `requestClose()`.
`closeBlocked` prevents dismissal while a nested identity confirmation is open.

The drawer owns native `dialog.showModal()` focus containment, initial title
focus, Escape/backdrop/close handling, scroll locking, unique accessible IDs,
and restoring the connected opener. Dirty closes use the existing confirmation
component. It is 36rem wide and becomes full-screen below the compact threshold.
Keep opener controls mounted behind the modal so focus can return after closing.
Forms retain their own API requests, validation, footer actions, and business state.

## Shared operation notifications

The CRM has one shared transient notification pattern: `ToastService` publishes
notifications and `ToastContainerComponent` renders them in the application
shell. Future modules, including Events V1, should use this infrastructure rather
than adding a second toast, snackbar, or ad-hoc notification system.

Use a toast for a short-lived, authoritative operation outcome, such as a
successful save, permission change, approval decision, cancellation, or request
submission. The message must use a concise, business-friendly title and explain
the result in plain language. A successful rejection, revocation, restriction,
or suspension is still a success outcome and therefore uses the success tone.
Pending governance proposals must say that approval is awaiting; they must not
be described as already applied. Never imply that removing a restriction alone
grants effective access.

Use the warning and error tones for operation-level warnings and failures. Do not
put raw API errors, credentials, tokens, personal information, request payloads,
or internal implementation details in a notification. Keep inline validation,
authorization-denied states, page-loading failures, pending indicators, durable
business warnings, and corrective modal errors in their persistent or contextual
location.

After a confirmed successful operation, close the relevant dialog, refresh the
authoritative affected state, and show exactly one outcome toast. Guard duplicate
submissions and keep the modal open with its entered reason when a corrective
failure is returned. A notification is announced through the shared live-region
behavior, has a dismiss control, uses the existing CRM semantic tokens, and
auto-dismisses after a short period; errors remain visible longer. The placement,
focus styling, contrast, responsive layout, and keyboard-accessible dismissal are
shared by the container and must not be reimplemented per feature.

### Application notification and error standard

Use `ToastService` for one authoritative, short-lived outcome of a user-initiated
mutation. Use `success` only after the API confirms the operation; use `warning`
for a completed operation with a material follow-up; use `error` when the
operation was not completed; and use `info` for non-error operational guidance.
Feature components provide the business context, while the shared service owns
stacking, dismissal, duration and duplicate suppression. Do not create feature
toasts, snackbars or global HTTP-error toasts.

Mutation failures should use a safe error toast and preserve unsaved input. Form
validation must also remain beside the relevant control with `aria-invalid` and
`aria-describedby`; a toast is not a replacement for inline validation. Keep
page-level error states for initial loads, unavailable resources and failures
that prevent the page from functioning, with retry actions where appropriate.

Consumers should pass plain-language messages only. `parseApiValidationError`
normalizes field and non-field API validation, authentication, permission,
not-found, conflict, rate-limit, network and unexpected-server outcomes. It
filters technical implementation details and returns a safe fallback when no
user-actionable message is available. Never display raw response objects,
constraint names, stack traces, credentials, tokens or sensitive data.

Notifications use the application shell's `ToastContainerComponent`, which
provides the shared live region, accessible dismissal, semantic icon/colour
pairing, responsive placement and automatic expiry. Do not move focus to a toast
or duplicate its message in a standalone mutation banner. Important validation
and corrective dialog messages must remain available after the toast expires.

### Adoption audit

The shared service and shell host are authoritative. Source inspection confirms
shared-toast usage in Events, Event Series, Speakers, Venues, Staff Management,
Privacy Administration and Legal Holds, including the principal mutation paths
covered by those areas. People, Marketing, Imports and some legacy
administration/catalogue drawers still contain feature-local mutation feedback;
they are migration follow-ups and must not introduce new notification patterns.
This audit is not a claim that those legacy paths have already been converted.

## Shared form layout and validation standard

Use the shared field structure in this order: an associated label with a required
indicator where applicable, the native or established CRM control, optional
staff-facing helper text, and an inline validation message. Use `crm-field`,
`crm-label`, `crm-control`, `crm-help` and `crm-error` with the existing design
tokens; do not create feature-local control or error styles.

`.crm-field` top-aligns its contents so a conditional helper or validation
message expands only its own grid item. Form grids may grow vertically, but
validation must never stretch or reposition the controls in neighboring columns.
Keep equivalent controls on the shared control height, use the existing spacing
tokens, and allow long messages to wrap naturally. Do not use fixed error heights
or truncate actionable messages. Collapse multi-column grids at the established
responsive breakpoint and preserve field order.

Every invalid control must retain the shared error border, expose
`aria-invalid="true"`, and associate its inline message through
`aria-describedby`. Cross-field errors belong under the most relevant control.
Keep unsaved values, clear resolved errors on correction, and use an error toast
for a failed submission without replacing the persistent inline message.

### Shared API validation and field-error standard

`src/app/core/http/api-validation.ts` is the canonical CRM boundary for mapping
safe API validation responses into reactive forms. New forms and drawers must
use `parseApiValidationError` and `applyApiValidationErrors`; consumers may
provide explicit field aliases when an API field name differs from the form
control name. Unmapped, cross-field and transport errors remain at form level;
field-addressable errors must stay beside their owning control.

Use `FieldErrorComponent` from `src/app/shared/ui/field-error.component.ts` for
the common inline presentation. Each control must have one stable, unique error
ID, bind `aria-invalid` and `aria-describedby`, and only announce messages once
they are actionable (touched or submitted). Domain-specific messages may be
passed explicitly, but must not replace a more precise server message without
an intentional precedence rule.

On value changes, clear only the edited control's API error while preserving
other API errors and client validators. Do not clear the whole form's server
state because an unrelated field changed. On submission, reveal invalid fields,
focus the first invalid control, prevent duplicate requests, preserve entered
values after recoverable failures, and keep safe form-level errors persistent.
For `409` revision conflicts, retain the draft for review, refresh authoritative
state where appropriate, and prevent retrying with stale revisions until the
user deliberately reopens or otherwise obtains a fresh baseline. Never expose
raw response payloads, technical implementation details, restricted values,
credentials or tokens. Collection and nested-form extensions must retain these
same invariants and add focused traversal/error-mapping tests before adoption.

#### Nested groups and FormArrays

The shared utility supports `FormGroup`, `FormArray`, and groups nested inside
arrays. Backend paths use dot-separated control paths, including numeric array
indexes: `speakers.0.name`. An array of primitive messages remains attached to
the owning field (`tags`), while an array of objects is traversed by index.
Nested `non_field_errors`, `detail`, and `__all__` messages attach to their
owning group or array; top-level non-field messages remain form-level.

Use explicit aliases for contract differences. Exact indexed aliases are valid,
and wildcard aliases preserve the array index, for example:

```ts
applyApiValidationErrors(form, parsed, {
  'speakers.*.name': 'rows.*.label',
});
```

For requests that can outlive an editable collection, capture
`captureApiValidationStructure(form)` before submission and pass the snapshot
as the fourth argument to `applyApiValidationErrors`. The helper compares
`FormArray` control identities and order. If an entry was added, removed or
reordered while the request was in flight, indexed response errors are rejected
as stale instead of being attached to a different logical record; the caller
should present the returned unmapped message at form level or refresh the
authoritative state. Flat and non-indexed errors remain compatible.

Apply errors to the actual nested control rather than copying messages into a
parallel signal. Subscribe each editable nested control to
`clearApiValidationError(control)` so editing one row clears only that row and
field. `clearApiValidationErrors` recursively clears a form when resetting or
closing it. FormArray additions, removals, and reordering should operate on the
actual controls so errors move with their record; never reuse a stale indexed
error map for a newly created row. Consumers remain responsible for capturing a
submission snapshot and deciding how to handle a rejected stale response.

For focus, provide a stable `data-form-control-path` or
`data-form-control-name` matching the mapped path where repeated controls need
disambiguation. The shared focus helper traverses nested controls in order and
skips disabled controls; collapsed or permission-restricted sections must be
opened or invalidated by the owning feature before focus is requested. Do not
use nested validation to reveal protected values or bypass capability-aware
field rendering. Nested server messages remain subject to the same safe-message
filtering, backend-authoritative authorization, draft-redaction, and privacy
rules as flat forms.

This is an adoption standard, not an application-wide migration mandate. New
and materially changed forms must follow it; existing local handlers remain
documented migration exceptions until an incremental module migration is
approved.

Helper text must explain what staff should enter or what the action does. Do not
mention missing dependencies, internal sanitization, database constraints,
framework limitations or development configuration. Shared drawers and dialogs
retain their fixed header, scrollable body, fixed footer, focus management and
busy guards while using the same field structure.

Privacy Administration now uses this standard for confirmed permission changes,
role-default changes, proposal approvals, rejections, cancellations, and pending
approval submissions. Other screens that still use page-local feedback, including
unrelated save flows, remain documented migration exceptions and were not changed
in this UI-polish stage. Legal Holds now uses the shared confirmation and toast
infrastructure.

Its four-tab presentation is componentized by ownership: the parent retains tab
navigation, shared governance state, API coordination, authorization refresh and
confirmation dialogs, while Staff Permissions, Role Defaults, and Governance
Requests/History own their templates and feature-specific styles. A small shared
Privacy Administration stylesheet contains common status, notice, and accessibility
patterns. This keeps each component within the existing stylesheet budget without
moving feature styles into global styles.

The filter drawer uses an optional `[drawerFooter]` projection for actions outside
the scrolling body. Existing drawers without projected footer content retain
their form-owned actions. `dialogId` optionally supplies an ID for an opener's
`aria-controls`; `--crm-drawer-width` can refine the desktop width (Filters uses
34rem). Filter drafts intentionally use `dirty=false`, so safe close discards
unapplied selections without the business-form discard confirmation.

## Shared CRM sidebar and navigation

`StaffCrmShellPageComponent` and `crm-navigation.ts` are the authoritative CRM
navigation architecture. Keep branding and the collapse control stationary;
only the navigation list scrolls vertically. The sidebar and navigation must
use `min-width: 0`, hidden horizontal overflow and token-based focus/scrollbar
styling so short viewports and keyboard focus remain usable without page-level
horizontal overflow.

Expanded navigation shows the existing module hierarchy, group labels, active
route highlighting and one expanded module at a time. Collapsed desktop
navigation is icon-only: labels, group headings, chevrons and child containers
are removed from layout so hidden links cannot receive focus. Each icon retains
an accessible name and tooltip. Activating a grouped module while collapsed
expands the sidebar and opens that module; route changes continue to restore the
active module. Mobile navigation remains the existing modal drawer behavior.

Use the existing `/branding/logo.png` asset without CSS cropping or invented
replacement artwork. No compact logo asset currently exists, so collapsed mode
uses the complete approved logo at a compact readable size; adding a dedicated
brand mark requires separate asset approval. The collapse control must expose an
accessible name and expanded state, and sidebar transitions must honor reduced
motion.

## Standard create/edit drawer reference

The Staff invitation drawer is the authoritative reference for CRM create and edit drawers.
Use `CrmDrawerComponent` for the header, close behavior, focus management, backdrop, scrollable
body, fixed footer and unsaved-change confirmation. Project footer actions through
`[drawerFooter]` and use the shared `crm-form-button crm-form-button--secondary` and
`crm-form-button crm-form-button--primary` classes, with Cancel immediately before the primary
action. Form bodies use `crm-field`, `crm-label`, `crm-control`, `crm-help`, shared validation
messages and token-based spacing. Keep drawer forms single-column unless the established
reference pattern or content complexity requires a responsive grid; feature-specific cards and
button styling should not be introduced for drawer-only presentation.

## Directory presentation

CRM directories use the Events directory as the reference pattern: a shared
page heading, responsive filter panel, optional advanced-filter drawer, record
count and page indicator, `crm-table-wrap`/`crm-table`, status badges and a
single chevron navigation affordance. User-facing record state is labelled
“Status”; backend lifecycle field names and filter parameters remain unchanged.
Operational status and publication status remain separate concepts for Events
and Event Series. Directory filters must use existing backend contracts and
only load operational selectors, such as facility definitions, when the
operator has the corresponding read capability.

## Detail workspace presentation

Detail workspaces may use the Event-style `workspace-tabs` pattern when a record
has independent overview, operational, media and activity areas. Tabs must be
keyboard-operable, expose their selected state, remain responsive on narrow
viewports, and may persist the selected tab through the route query string. A tab
must not be used as an authorization boundary: protected tabs and data requests
remain capability-aware, and protected state must be cleared when access is lost.

Venue and Space workspaces are the current implementation reference for this
pattern. Venue-specific tabs include Spaces and Contacts; Space workspaces retain
parent Venue location as inherited context and do not expose a nested Spaces or
independent Contacts tab. Operational editors should be scoped to the selected tab
and should reuse `CrmDrawerComponent` for future form-drawer conversions.

## Detail section header and empty-state standard

Bounded sections within Event, Event Series and other CRM detail workspaces use
the shared `.crm-section-heading` structure: a left-aligned title and supporting
context in `.crm-section-heading__copy`, with status indicators and authorized
section actions in `.crm-section-heading__actions`. Keep the action area in the
same header position for empty and populated states. Section-level create or
continue actions use the solid teal `crm-button crm-button--secondary` variant
with the shared `.crm-button__icon` plus icon; gold `crm-button--brand` remains
reserved for page-level primary actions.

Use `StateMessageComponent` (`app-state-message`) for section empty states with
`centered`, a relevant icon path, concise heading and supporting message. Keep
the shared full-width surface, border, radius, spacing and minimum height. Empty
state copy must reflect the effective permission and lifecycle state: do not
instruct read-only or unauthorized users to perform an unavailable action.
Reuse this pattern for Event Series sections while preserving genuine domain
differences. Do not add feature-local empty-state cards, action placement or
button/icon styling when these shared patterns apply.
