# Events V1 — Staff CRM frontend

Status: **Working-tree UI integration updated; focused test execution remains
environment-blocked.** The committed CRM baseline is `3882104`; current
working-tree changes remain uncommitted pending Stage 1 acceptance.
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

The current committed CRM head also provides Events capability codes in the
client allowlist and types, plus service methods for deletion, publication
schedules, event media, series, recurrence preview, and occurrence generation.

The current uncommitted CRM worktree additionally adds `/event-series`,
`/event-series/new`, and `/event-series/:id` routes with list, create, preview,
and occurrence-generation pages. These are source-inspected **Unverified**
workflow work, not part of the committed baseline. The same worktree also has
uncommitted Event detail-page changes, so it is not an accepted build baseline
until the CRM owner reconciles and validates the change.

The Events directory integration now follows the People and Staff directory
patterns: full-width workspace layout, shared filter controls, server-backed
search/filter/sort/date query parameters, result counts, pagination, shared
status badges, responsive table overflow and keyboard-visible record links.

The Create/Edit Event editor now uses a responsive main/sidebar workspace with
shared section cards, date/time, location, venue, taxonomy, visibility and
publication guidance. Cover files are staged in the browser and uploaded only
after the Event save succeeds; partial cover-upload failure preserves the saved
Event and provides a retry path through Media. No rich-text editor dependency
is installed, so the existing sanitized HTML contract remains a documented
limitation rather than introducing an unsafe local editor.

The detail workflow currently provides:

- a structured Overview, Media, Publication and Activity history workspace;
- a compact permission-aware Actions menu and yellow Edit event action;
- separate loading, empty, permission-denied and retry states for protected
  media and audit activity requests;

- publish/unpublish, cancel, postpone, archive, and restore confirmations;
- eligible never-published draft deletion with the API confirmation text;
- publication schedule creation, listing, and cancellation for pending or
  failed schedules, using a client-generated idempotency key;
- event media listing, upload or YouTube/Vimeo reference creation, and removal;
- service-level media metadata update support, but no user-facing metadata edit
  controls in the current detail template.

These client checks only control presentation. The API session and capability
boundary remains authoritative.

Publication schedule loading has an independent loading/error/empty state and
retry action; schedule reads use `EVENTS_READ`, while schedule mutations remain
`EVENTS_PUBLISH`. The shared Events service also exposes the source-aligned
EventSeries media collection contract. A local live-server probe still showed
the pre-refresh `POST`-only Allow header for event media and schedules, so the
dev server must be reloaded before browser UAT can validate the source GET
contracts.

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

The committed CRM head contains the Events list, write, and detail files but
does not add a series route or series page. The previous Stage 1 handoff records
`npm run build` as successful with existing CSS budget warnings and the
component test runner as blocked by local `spawn EPERM`; this documentation
review did not rerun either command.

## Scope limits

The committed CRM reference does not currently provide a workflow for:

- series editing or excluded-occurrence management; the uncommitted worktree
  adds series creation, preview, and occurrence-generation pages, but those
  pages remain unverified and unaccepted;
- media metadata editing; the service method exists, but the current template
  has no edit controls;
- media delivery; the workspace deliberately exposes no consumer delivery URL;
- taxonomy or reusable-venue administration screens;
- online-access administration beyond the capability-aware event form;
- consumer/public event views, Community/Mobile integration, registration,
  ticketing, attendance, or payments.

Direct API calls remain subject to the API’s session and capability boundary.
Client-side hiding must not be documented or relied upon as authorization.

## Verification and review evidence

- Source review covered `src/app/core/events/`, `src/app/features/events/`,
  `src/app/app.routes.ts`, the CRM shell, and staff-access projection code.
- CRM Events implementation baseline is commit `3882104`, including the
  earlier Events commits `e156bbb` and `b39cb3f`.
- `npm run build` passed on 30 November 2026 with existing unrelated CSS budget
  warnings. The focused Angular test command remains blocked by local
  `spawn EPERM`; no test result is claimed from that run.
- Events component specs exist but have not been executed. No browser UAT or
  independent Frontend/QA/OWASP sign-off is available in the reviewed
  workspace evidence.

Cross-repository acceptance remains blocked by changing API route source,
unverified uncommitted series pages, unexecuted
API authorization and series online-field coverage, missing CRM media metadata
controls, and unverified capability-projection compatibility.
