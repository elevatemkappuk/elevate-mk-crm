# Events business guide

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

Status: Implemented in the Phase 3F.6 CRM integration; automated tests and
browser/UAT verification remain deferred to Phase 9 — Final Hardening.
