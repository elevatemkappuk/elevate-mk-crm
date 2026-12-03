# Elevate MK CRM agent guidance

Read [`docs/ui-foundation.md`](docs/ui-foundation.md) before implementing or
refining CRM workflows. It is the authoritative source for shared buttons,
semantic action colours, tables, confirmation dialogs, status badges,
accessibility, loading guards, toast feedback and historical presentation.

Reuse the existing shared components, CSS classes and `--crm-` design tokens.
Do not create feature-local colour systems or duplicate dialog/toast patterns.
Preserve backend authorization, privacy boundaries, API contracts, keyboard
accessibility, responsive behavior and the separate TypeScript, HTML,
CSS/SCSS and component-test file convention. Larger visual inconsistencies,
business-rule changes or architecture changes require separate authorization.

## Testing and CI acceptance

Testing changes must follow the mandatory isolation, deterministic async,
runtime reproducibility, regression, and CI acceptance standards in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#crm-testing-and-regression-acceptance).
In particular, tests must own their dependency instances and state, avoid
timing-based synchronization and leaked mocks, preserve meaningful assertions,
and finish without unhandled promise rejections. Local success is not GitHub CI
acceptance: the applicable workflow must pass against the candidate commit
before final regression acceptance is declared.
