# Events Phase 3H - CRM Attendee Discovery

Checkpoint note: Phase 3H CRM attendee-discovery and restriction-management
functionality is implemented. Manual functional acceptance for this checkpoint
was reported successful; automated tests were added but not executed under the
repository's pre-Phase-9 testing policy. Browser/UAT, independent security and
concurrency acceptance remain deferred.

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

Event detail will eventually show the backend-authoritative confirmed attendee
count and a preview of visible avatars. A dedicated attendee page will provide
privacy-filtered, paginated search by name, job title and company.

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

Phase 3H frontend functionality is implemented in this repository;
automated tests and browser verification remain deferred. Required future verification
includes authorization and privacy regression coverage, audit attribution,
pagination/search isolation, PostgreSQL concurrency checks and browser/UAT.
AUTH-001 remains an accepted risk and Django Admin remains unchanged.
