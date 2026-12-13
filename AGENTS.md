# Elevate MK CRM agent guidance

Read [`docs/ui-foundation.md`](docs/ui-foundation.md) before implementing or
refining CRM workflows. It is the authoritative source for shared buttons,
semantic action colours, tables, confirmation dialogs, status badges,
accessibility, loading guards, toast feedback and historical presentation.

For any CRM create/edit workflow that uses PATCH or an update-like payload,
also follow the **CRM-wide partial-update and protected-field standard** in
[`docs/ui-foundation.md`](docs/ui-foundation.md#crm-wide-partial-update-and-protected-field-standard).

For protected media work, follow the canonical cross-repository standard in
`../elevate-mk-api/docs/MEDIA_DELIVERY.md` and the CRM delivery evidence in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Use native browser rendering for
ordinary images and videos where the approved API preview contract supports it;
retain exact-origin, credential-free signed binary retrieval for PDF.js and
protected document downloads.
Build explicit writable-field payloads, preserve omission versus explicit
clearing, and keep server-managed and capability-protected fields out of
client writes. Feature-specific command endpoints remain governed by their
documented confirmation, reason, revision and impact-token contracts.

Reuse the existing shared components, CSS classes and `--crm-` design tokens.
Do not create feature-local colour systems or duplicate dialog/toast patterns.
Detail-tab sections must use the shared `.crm-section-heading` structure and
keep authorized section actions in the right-hand header action group in both
empty and populated states. Use solid teal `crm-button--secondary` actions with
the shared `.crm-button__icon`; reserve gold `crm-button--brand` for page-level
primary actions. Use `app-state-message` for centered, permission-aware section
empty states and do not duplicate feature-local empty-state cards or buttons.
Use `ToastService` and the shell `ToastContainerComponent` for authoritative
mutation outcomes. Keep success/error/warning messages plain-language and
safe; preserve inline field validation and persistent page-level loading errors.

Action menus and action groups are permission-aware: render them only when at
least one effective-capability-authorized and lifecycle-applicable action is
available. Hide the trigger, panel, separators, and layout space when the set
is empty; retain authorized read-only View actions. Re-evaluate and close an
open menu when effective access or record state removes its last action. Do not
use role names or client-side visibility as a replacement for backend
authorization.
Use `parseApiValidationError` for API failures, never expose raw technical
errors, and do not add global HTTP-error toasts or duplicate notifications.
Validation and helper messages must never alter the dimensions or alignment of
neighbouring form controls. Use established shared form field wrappers, layout
utilities, design tokens and validation components.
New and materially changed CRM forms and drawers must use the shared API
validation and `FieldErrorComponent` standard documented in
`docs/ui-foundation.md`: stable unique error IDs, `aria-invalid`/
`aria-describedby`, touched/submitted visibility, selective edited-field error
clearing, first-invalid focus, safe form-level fallbacks, preserved drafts and
conflict-aware revision handling. Keep domain-specific validation beside the
owning control and do not introduce competing field-error components or local
API parsers. Existing forms are not migrated automatically; migrate them in
approved incremental slices with focused regression coverage.
Every form, drawer and dialog submit control must also follow the Form
Submission Eligibility standard in `docs/ui-foundation.md`: use genuine
disabled semantics until valid, settled, permitted and otherwise eligible;
include in-flight, dependency and conflict guards; compare normalized writable
values with the saved baseline for no-op edit prevention; and retain
defensive handler guards, optional-empty semantics and documented command
exceptions.
Use `StaffCrmShellPageComponent` and `crm-navigation.ts` for CRM navigation;
do not create feature-local sidebars. Preserve the stationary-brand,
scrollable-navigation split, collapsed icon-only accessibility, active-group
behavior, route persistence and mobile drawer behavior.
Preserve backend authorization, privacy boundaries, API contracts, keyboard
accessibility, responsive behavior and the separate TypeScript, HTML,
CSS/SCSS and component-test file convention. Larger visual inconsistencies,
business-rule changes or architecture changes require separate authorization.

## Testing and CI acceptance

Testing changes must follow the mandatory isolation, deterministic async,
runtime reproducibility, regression, and CI acceptance standards in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#crm-testing-and-regression-acceptance).
Whenever frontend specs are added or modified, run the specification-specific
TypeScript check (`npx tsc --noEmit -p tsconfig.spec.json`) alongside the
application check. This validates the Vitest-backed Angular specs themselves;
an application-only compilation is insufficient. Intermediate implementation
work must still defer automated test execution unless explicitly authorized.
In particular, tests must own their dependency instances and state, avoid
timing-based synchronization and leaked mocks, preserve meaningful assertions,
and finish without unhandled promise rejections. Local success is not GitHub CI
acceptance: the applicable workflow must pass against the candidate commit
before final regression acceptance is declared.
