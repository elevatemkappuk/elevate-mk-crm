# Venue management frontend

The CRM venue workspace is available at `/venues` for staff with `EVENTS_READ`. It provides paginated search, lifecycle filtering, create/edit flows, duplicate-safe API integration, explicit writable payloads, and capability-aware field projection. Venue detail is available at `/venues/:id`; Space detail and editing are available at `/venues/:venueId/spaces/:spaceId` and `/edit`.

The shared `VenueOperationsEditorComponent` is used for parent Venues and Spaces. It supports layout capacity upserts with positive-capacity validation, searchable active facility assignment, indicative hire-rate creation for fixed, starting-from, free and quotation-required pricing, contact creation, protected JPEG/PNG/WebP uploads, secure preview URLs, and atomic gallery reorder with concurrent-submit protection.

Operational content requires `EVENTS_VENUE_OPERATIONS_READ`; operational mutations additionally require `EVENTS_VENUE_OPERATIONS_MANAGE`. Contacts require independent `EVENTS_VENUE_CONTACT_READ` and `EVENTS_VENUE_CONTACT_MANAGE` capabilities. Restricted instructions are written only when `EVENTS_LOCATION_RESTRICTED_MANAGE` is present. The API remains authoritative for ownership, validation, primary-contact rules, currency validation, protected projections and 401/403 responses.

The photograph workspace uses authorized API preview endpoints and does not persist storage keys or signed URLs. Uploads are limited client-side to JPEG, PNG and WebP with the configured front-end size guard; backend validation remains authoritative. Current and failed gallery state is preserved by only replacing local state after successful responses.

The API exposes layout create/upsert plus update/removal, facility-definition list/create/update, assignment update/soft-removal, rate create/update/deactivation, contact create/update/deactivation, and photograph metadata/reorder/soft-removal routes. Removal of operational records is soft where the model provides `is_active`; layout removal uses the dedicated layout route. All mutations remain parent-scoped and capability-protected.

Shared event-location editing, snapshot refresh and recovery workflows remain outside this implementation. Remaining runtime verification includes browser-level authorization-revocation behavior and live protected-media expiry handling; automated tests were added but not executed under the repository policy.
