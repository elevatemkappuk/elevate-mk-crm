# Events V1 — Staff CRM frontend

Status: **Implemented in source; production build verified, component tests blocked by the local runner.**
The API contract and authorization rules are authoritative in
[the API Events document](../../elevate-mk-api/docs/EVENTS.md). This document
records the CRM client surface and its current integration limits.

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

The current uncommitted CRM worktree additionally adds Events capability codes
to the client allowlist and types, service methods for deletion, publication
schedules, event media, series, recurrence preview, and occurrence generation.

## Current integration state

The frontend uses the existing Django CRM session and CSRF-enabled HTTP client.
`StaffAccessService.hasCapability()` controls navigation and action visibility
only; it is not a security boundary. The API must enforce `EVENTS_*` capability
checks on every request.

The API source now includes the Events capability codes in
`CRM_EFFECTIVE_ACCESS_DISCLOSURE_ALLOWLIST`, matching the CRM capability
types. The API `0013_events_capabilities` migration seeds the event
capabilities and role defaults; runtime projection authorization coverage
remains outstanding.

The current CRM worktree modifies the Events list, write, and detail files but
does not add a series route or series page. The current completion pass ran
`npm run build` successfully with existing CSS budget warnings; the component
test runner was blocked by local `spawn EPERM`.

## Scope limits

The CRM client does not currently provide a verified workflow for:

- series creation/editing, recurrence preview, excluded occurrences, or
  occurrence generation;
- publication scheduling and cancellation;
- media upload, metadata editing, removal, or delivery;
- cancellation/postponement, deletion, taxonomy, venue, or online-access
  administration screens;
- consumer/public event views, Community/Mobile integration, registration,
  ticketing, attendance, or payments.

Direct API calls remain subject to the API’s session and capability boundary.
Client-side hiding must not be documented or relied upon as authorization.

## Verification and review evidence

- Source review covered `src/app/core/events/`, `src/app/features/events/`,
  `src/app/app.routes.ts`, the CRM shell, and staff-access projection code.
- CRM Events implementation commits are `e156bbb` and `b39cb3f`.
- The previous Stage 1 handoff records `npm run build` as passed on 30 November
  2026 with existing CSS budget warnings; the current worktree requires a new
  build after the missing/deleted components are resolved.
- Events component specs exist but have not been executed. No browser UAT or
  independent Frontend/QA/OWASP sign-off is available in the reviewed
  workspace evidence.

Cross-repository acceptance remains blocked by the API read-authorization and
series online-field discrepancies documented in the API Events verification
record, the incomplete CRM working tree, and the unverified capability
projection compatibility.
