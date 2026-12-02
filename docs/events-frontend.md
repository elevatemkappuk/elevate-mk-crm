# Events V1 — Staff CRM frontend

Status: **Working-tree UI integration and polish updated; automated frontend
tests remain deferred for final hardening.** This document records source and
build evidence for the current uncommitted Events workspace; no commit or
deployment is implied.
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

The current CRM worktree also provides `/event-series`, `/event-series/new`,
and `/event-series/:id` routes with list, create, preview, and
occurrence-generation pages. These workflows are **Implemented / Unverified**
until final hardening and browser acceptance are complete.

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
- the shared `AuditTimelineComponent` for Event activity, with newest-first
  date grouping, semantic markers, actor/timestamp presentation and safe
  primitive before/after changes. Event action labels remain mapped in the
  Event detail container; the shared component does not contain domain or
  authorization logic;

- publish/unpublish, cancel, postpone, archive, and restore confirmations;
- eligible never-published draft deletion with the API confirmation text;
- publication schedule creation, listing, and cancellation for pending or
  failed schedules, using a client-generated idempotency key;
- event media listing, upload or YouTube/Vimeo reference creation, and removal;
- user-facing media metadata editing for title, caption, alternative text and
  access level; series media remains preview-oriented in the current workspace.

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

The API source now includes the Events capability codes in
`CRM_EFFECTIVE_ACCESS_DISCLOSURE_ALLOWLIST`, matching the CRM capability
types. The API `0013_events_capabilities` migration seeds the event
capabilities and role defaults; runtime projection authorization coverage
remains outstanding.

The current worktree includes the Events list, write, detail, and Event Series
screens. Final automated frontend tests and browser UAT remain deferred.

## Scope limits

The current CRM reference does not currently provide a workflow for:

- series editing or excluded-occurrence management; the uncommitted worktree
  adds series creation, preview, and occurrence-generation pages, but those
  pages remain unverified and unaccepted;
- full Event Series editing, excluded-occurrence management, or a dedicated
  future-series update UI; the current worktree provides series list,
  creation, detail, recurrence preview and bounded occurrence generation;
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
- The current polish-stage `npm run build`, TypeScript validation and
  `git diff --check` results are recorded in the coordinated handoff; existing
  CSS budget warnings remain and automated frontend tests are intentionally
  deferred.
- Events component specs exist but have not been executed. No browser UAT or
  independent Frontend/QA/OWASP sign-off is available in the reviewed
  workspace evidence.

Cross-repository acceptance remains dependent on API authorization and series
online-field coverage, live-server refresh before browser UAT, and final
capability-projection verification. Outstanding product follow-ups include
taxonomy/venue administration, consumer media delivery, and public/Community/
Mobile workflows.
