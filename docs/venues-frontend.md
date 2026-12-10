# Venue management frontend

The CRM venue workspace is available at `/venues` for staff with `EVENTS_READ`. It provides paginated search, lifecycle filtering (active and inactive by default), optional facility filtering, loading/empty/error states, create/edit flows, duplicate-safe API integration, explicit writable payloads, and capability-aware field projection. Venue detail is available at `/venues/:id`; Space detail and editing are available at `/venues/:venueId/spaces/:spaceId` and `/edit`. Space rows and event/series associations link to their scoped CRM records.

Venue and Space detail pages use the API dependency projection before lifecycle actions. Archive and restore require their dedicated capabilities; deactivation and reactivation require venue-management capability; every action requires an explicit reason and the API revalidates lifecycle state and dependencies. Restores return records to `INACTIVE`, archived parent Venues make Spaces read-only, and no permanent-delete control is exposed. Venue and Space create/edit forms use explicit payloads, preserve protected values on failed saves, and warn before discarding dirty work. Venue maps open a fixed HTTPS Google Maps search using coordinates when both are present, otherwise the parent structured address; no geocoding or maps SDK is used.

Venue and Space payload construction follows the current serializer contract: optional text fields are sent as empty strings when cleared, nullable coordinates and capacities remain `null`, and protected fields are omitted unless independently authorized. Duplicate detection sends only its supported fields. Backend field-validation responses are projected into a safe form summary with field names and actionable messages while entered values remain in the form.

The Venue and Space write editors use the shared `parseApiValidationError`,
`applyApiValidationErrors`, `clearApiValidationError` and `FieldErrorComponent`
foundation. API messages are attached to the owning control, announced through
the existing field semantics, and cleared only when that control changes; other
server errors and client validation errors remain intact. Unmapped errors stay
in the form-level summary. Coordinate and postcode checks use the same control
error path, and failed saves preserve the dirty draft and change-aware update
payload.

The shared `VenueOperationsEditorComponent` is used for parent Venues and Spaces. It supports layout capacity upserts with positive-capacity validation, searchable active facility assignment, indicative hire-rate creation for fixed, starting-from, free and quotation-required pricing, contact creation, protected JPEG/PNG/WebP uploads, credentialed native API `/preview/` image rendering, and atomic gallery reorder with concurrent-submit protection.

Operational content requires `EVENTS_VENUE_OPERATIONS_READ`; operational mutations additionally require `EVENTS_VENUE_OPERATIONS_MANAGE`. Contacts require independent `EVENTS_VENUE_CONTACT_READ` and `EVENTS_VENUE_CONTACT_MANAGE` capabilities. Restricted instructions are written only when `EVENTS_LOCATION_RESTRICTED_MANAGE` is present. The API remains authoritative for ownership, validation, primary-contact rules, currency validation, protected projections and 401/403 responses.

The photograph workspace uses authorized API preview endpoints with `crossorigin="use-credentials"` and does not persist storage keys or signed URLs. Uploads are limited client-side to JPEG, PNG and WebP with the configured front-end size guard; backend validation remains authoritative. Active photographs are shown by default; the shared editor can request `status=all` to show removed photographs, which are labelled, excluded from previews and ordering, and can be reactivated with a replacement file when required by the API contract. Current and failed gallery state is preserved by only replacing local state after successful responses. See the [cross-repository media-delivery standard](../../elevate-mk-api/docs/MEDIA_DELIVERY.md) for the distinction from PDF.js and protected document binary retrieval.

The API exposes layout create/upsert plus update/removal, facility-definition list/create/update, assignment update/soft-removal, rate create/update/deactivation, contact create/update/deactivation, and photograph metadata/reorder/soft-removal routes. Removal of operational records is soft where the model provides `is_active`; layout removal uses the dedicated layout route. All mutations remain parent-scoped and capability-protected. The Venue form presents the API's single general-arrival/directions field once; Venue descriptions are not sent because the current Venue contract does not expose a description field.

Shared event-location editing, snapshot refresh and recovery workflows remain outside this implementation. Remaining runtime verification includes browser-level authorization-revocation behavior and live protected-media expiry handling; Increment 2 regression tests and the complete CRM/API hardening suites remain unexecuted by explicit instruction. The Increment 1A requirements also remain open: the complete Django regression suite, PostgreSQL archive-versus-Agenda-mutation concurrency verification (including the existing Windows execution blocker), and final backend lifecycle acceptance.

## Detail workspace

Venue detail uses a URL-backed tab workspace at `/venues/:id?tab=...` with Overview,
Spaces, Capacity & facilities, Hire rates, Contacts, Photos and Activity tabs. Protected tabs
are omitted when the operator lacks the corresponding read capability. Space detail
uses the same pattern at `/venues/:venueId/spaces/:spaceId?tab=...` with Overview,
Capacity & facilities, Hire rates, Photos and Activity; parent Venue location is displayed as
inherited context and is not editable from the Space workspace.

Overview cards use the current Venue serializer contract, including `directions`
rather than an unsupported description or arrival-instructions field. Country codes
are projected to human-readable names. Google Maps navigation prefers a complete
coordinate pair and otherwise uses the structured address; restricted values are not
included in navigation URLs.

Operational content is scoped to the selected tab and remains capability-guarded by
the existing `VenueOperationsEditorComponent`. The Facilities tab is composed of
independent Layouts and capacities and Facilities cards. Layout creation/editing,
facility assignment editing, and facility catalogue management use the shared
`CrmDrawerComponent`; catalogue creation generates a safe slug while existing
identifiers are preserved during rename. Contacts have an independent contact-read
loading path and do not trigger unrelated operational requests when operations access
is unavailable. Photograph controls, including removed-photograph visibility, are
rendered only in the Photos tab.
