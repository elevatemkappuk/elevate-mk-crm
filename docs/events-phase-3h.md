# Events Phase 3H - CRM Attendee Discovery

Status: **Phase 3H CRM development and technical hardening complete.** Manual
functional acceptance and final local regression evidence are recorded below.
This document does not represent production deployment acceptance.

Status: **API Phase 3H.7–3H.8 implemented; CRM Phase 3H.9 attendee-discovery
and restriction management UI implemented.** The API document
[EVENTS_PHASE_3H](../../elevate-mk-api/docs/EVENTS_PHASE_3H.md) is the
authoritative contract.

## CRM responsibilities

- Use `EVENTS_EDIT` for Event-level attendee-discovery configuration.
- Allow authorized staff to disable both attendee lists and counts for an
  Event without changing registration, capacity or ticket validity.
- Restrict individual attendance-visibility suppression and removal to CRM
  Admins with the required permissions.
- Require a reason for individual and Event-level restrictions.
- Preserve audit attribution for restrictions, removals, configuration changes
  and authorization denials.
- Do not allow staff to opt a member into attendance visibility.
- Do not modify Django Admin.

The existing Participants workspace remains the staff operational surface and
continues to use its existing CRM capability and privacy controls. Community
attendee discovery must not reuse staff participant projections. The CRM
Participation settings drawer presents a single scrollable form with a compact
Community attendee visibility section directly below Registration status.
Registration and attendee discovery retain independent drafts and revisioned
saves; the shared footer submits only changed configurations, preserves
successful partial saves, and never silently discards a dirty draft. Event settings now consume the revisioned
attendee-discovery GET/PATCH API and explicitly
explain that disabling discovery does not affect tickets, registrations or
capacity. Person profiles and participant context use one shared restriction
panel for CRM Admin-only global/Event-scoped restriction history and reasoned
creation/removal.

## Member and Event behavior

Community Event detail shows the backend-authoritative attendee count and
preview; the dedicated Community page provides privacy-filtered, paginated
search by name, job title and company. CRM configures the Event-level setting
and restrictions but does not calculate or expose Community projections.

Confirmed counts include hidden identities and Staff-created native
registrations, including anonymous non-members. Lists show only identities that
pass directory visibility, attendance visibility, per-Event preferences and
staff restrictions. Pending reconfirmations, cancelled registrations,
external/Eventbrite records and cancelled Events are excluded.

Event discovery is enabled by default. Attendance visibility is enabled by
default for new Community profiles; explicit member opt-outs and ambiguous
legacy false values remain preserved. There is no independent feature flag.
Existing personal Phase 3F behavior remains unchanged when native registration
is disabled.

## Security and acceptance

The API enforces Community-session-only UUID endpoints, privacy-safe
projections, throttling, private/no-store caching and authorization. The CRM
must not calculate counts, apply privacy rules or expose contact details,
internal identifiers, tickets or credentials.

Phase 3H frontend functionality is implemented in this repository. The final
local CRM regression run passed 1,235/1,235 tests across 161 spec files with
zero failures and zero skips in 20.29 seconds. Application/specification
TypeScript checks, the production build and `git diff --check` passed. Existing
component stylesheet budget diagnostics remain non-blocking warnings.

The API's PostgreSQL concurrency/rollback evidence and independent security
assessment/re-review completed without an unresolved Phase 3H blocker. Browser/
E2E and UAT, environment-specific deployment acceptance, production cache,
throttle and CSRF verification, gateway, HSTS and notification-provider checks
remain release gates. Existing Angular bundle/stylesheet warnings and Windows
execution limitations remain recorded. AUTH-001 remains an accepted risk and
Django Admin remains unchanged.
