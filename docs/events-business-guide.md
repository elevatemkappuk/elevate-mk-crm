# Events business guide

Phase 3H development and technical hardening are complete locally. Manual
functional acceptance and final CRM regression evidence are recorded in the
technical Phase 3H guide; this is not production deployment acceptance.

## Phase 3H attendee discovery

The approved attendee-discovery requirements are recorded in
[events-phase-3h.md](events-phase-3h.md). Confirmed counts are independent of
individual consent, while visible identities remain subject to directory and
attendance visibility plus CRM restrictions. The API policy and CRM
configuration surface are implemented. New Community profiles are attendance
visible by default; explicit opt-outs remain respected. The Participation settings drawer
exposes Event-level discovery configuration and preserves independent
revisioned saves without changing registration, capacity or ticket state;
Community attendee-detail UI remains outside this CRM milestone.

## Eligibility changes and affected registrations

Changing an Event's registration eligibility can affect people who are already
registered. Staff first save the proposed settings normally. If existing native
registrations would no longer satisfy the proposed policy, the CRM opens an
eligibility-impact review showing the affected count and privacy-safe participant
details.

The review explains that confirmation will cancel affected registrations, revoke
their current tickets and queue cancellation notifications. Nothing is applied
until staff select **Confirm and apply**. Closing the review leaves the proposed
settings unapplied. A preview that expires or becomes stale must be regenerated
and reviewed again; the CRM never confirms a refreshed preview automatically.

The impact list and cancellation reasons are calculated by the backend. The CRM
does not infer eligibility, expose contact details, or replace backend
authorization. The workflow uses the existing `EVENTS_EDIT` and
`EVENTS_PARTICIPATION_READ` permissions. After confirmation, the CRM reloads the
Event's authoritative registration and participation data.

## Phase 3F functional acceptance record

## Phase 3H final development and hardening evidence

The final local CRM regression run passed 1,235/1,235 tests with zero
failures and zero skips. PostgreSQL concurrency/rollback evidence and the
independent security assessment/re-review are recorded in the API authority
document. Browser/E2E, UAT and environment-specific deployment acceptance
remain release gates; AUTH-001 remains an accepted risk and Django Admin is
unchanged.

The Phase 3F CRM source also reflects the governed Membership-ending and
policy-specific ticket rules supplied by the API. Membership ending cancels
applicable members-only native participation, revokes current tickets,
releases reserved capacity, queues cancellation work and preserves audit and
history; non-member-eligible participation is preserved. Membership
reactivation does not restore cancelled participation. Django Admin is
unchanged and its lifecycle bypass remains a documented deferred limitation.

Manual verification identified and source corrections addressed the Contact
eligibility-impact bypass, stale preview/digest handling, redundant Person
Type reason, status/reason presentation, compact responsive review layout,
settings cancel/discard behavior, stale configuration warning, paired
date/time validation, publication validation feedback and participant source
labels. These are corrected findings rather than a blanket manual pass; only
explicitly successful retests are accepted. Automated tests were added but
not executed. Phase 9 requires the full regression suites, browser/UAT,
PostgreSQL concurrency and rollback checks, independent security review and
all outstanding build/system checks. AUTH-001 is an approved Accepted Risk,
not a Phase 3F or Phase 9 remediation item; its privileged-workflow
consequences and unchanged Django Admin boundary are recorded in the security
guides.

Status: Implemented in the Phase 3F.6 CRM integration; automated tests and
browser/UAT verification remain deferred to Phase 9 — Final Hardening.
