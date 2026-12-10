# Sponsor Management terminology

Status: Implemented for the Sponsor Management V1 presentation layer.

“Sponsorship agreement” is the user-facing business term used throughout the CRM for a commercial sponsorship relationship. This includes directory headings, actions, drawers, contextual Event and Event Series views, notifications, accessibility labels and activity presentation.

`SponsorshipArrangement` remains the internal technical domain identifier. Django models, database tables and fields, API endpoints and response properties, Angular routes and query parameters, permission identifiers, service/component identifiers and persisted audit operation identifiers are unchanged for compatibility.

Existing audit records are not rewritten. Stored operation identifiers continue to be mapped to staff-friendly agreement terminology when displayed in the CRM.
