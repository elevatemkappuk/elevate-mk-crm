# Staff Management V1 — Business Guide

Status: **Directory/detail, governance, role changes, staff-access lifecycle and invitation acceptance implemented; CRM verification complete, cross-platform/runtime verification pending**

This guide describes the Staff Management capability for authorized Elevate MK
administrators. The unified workspace provides Staff, Invitations and
Administrator Approvals tabs. Invitation-backed onboarding, Administrator approvals, direct
role changes, staff-access deactivation and reactivation are available;
cross-platform runtime verification remains pending. Invitation lifecycle status and email
delivery status are presented separately; resend and cancellation are available
only where the backend authorizes them.

## Purpose

Staff Management will provide an operational alternative to relying on Django
Admin for routine CRM staff administration. It will manage operational CRM
access while keeping User accounts, Membership, Community access, privacy
permissions and Django technical privileges as separate responsibilities.

## Roles

- **CRM Administrator** — authorized to perform Staff Management operations permitted by the backend.
- **CRM Manager** — does not manage staff in V1.
- **CRM Viewer** — does not manage staff in V1.
- **Eligible Django Superuser** — may access Staff Management through a narrow technical exception, without automatically receiving general CRM access.

The backend decides whether an action is allowed. A hidden button is not proof
that an operation is unavailable or secure.

## Approved business rules

Staff Management will preserve the following rules:

1. Staff receive secure invitations and choose their own password.
2. New Staff onboarding always creates a new STAFF Person and User.
3. Existing Person selection and account reuse are not supported by new onboarding.
4. Former Staff reactivation reuses the existing Staff Person and User.
5. Existing active Users keep their existing credentials when using the separate invitation or reactivation workflows.
6. Membership and Community access are not automatically changed.
7. One CRM-family role is active at a time.
8. CRM Administrator authority requires two distinct administrators.
9. Administrators cannot use Staff Management to perform prohibited actions on themselves.
10. Staff access deactivation is separate from disabling the User account.
11. Former Staff with an eligible previously activated account can restore Viewer
    or Manager access immediately; Administrator reactivation still requires
    independent approval. First-time onboarding remains invitation-backed.
12. Privacy grants suspended during deactivation do not automatically return.
13. New Staff onboarding starts both the login email and Person contact email
    from one required submitted address; after creation they remain separate
    fields managed through their authorized workflows.
14. New Viewer and Manager onboarding does not require an onboarding reason;
    Administrator onboarding requires a mandatory administrative reason and
    independent approval. The approving Administrator does not provide a second
    reason; rejection and cancellation retain mandatory decision reasons.
14. Technical accounts receive restricted actions.
15. Lifecycle actions and denied sensitive operations are audited.

## Staff and Community identity boundary

`Person` classification is a permanent domain boundary. A Community identity
cannot be converted into a Staff identity, and a Staff identity cannot be
converted into a Community identity. Staff deactivation preserves the Staff
identity, and reactivation reuses that existing Staff identity.

The same physical individual may have separate Community and Staff
`Person`/`User` identities. Staff onboarding always creates a new STAFF Person
and User; it must not reuse a Community member identity or overwrite its
Membership or contact data. Existing Staff identities use the dedicated
lifecycle or reactivation workflow. Staff duplicate signals are domain-scoped,
while login-email uniqueness remains global. The backend remains authoritative;
CRM visibility or form restrictions do not grant permission.

## Available workflows

The CRM provides:

- Staff directory and detail view;
- server-side search, filters and pagination;
- role, account, invitation and Administrator approval state;
- Administrator approval queue and proposal review;
- read-only staff activity history;
- new Staff identity validation and transactional invitation submission;
- public new-account invitation acceptance;
- existing-account authentication followed by invitation acceptance;
- backend-authorized role changes between Manager and Viewer;
- staff-access deactivation without account disablement;
- immediate eligible Manager/Viewer reactivation and Administrator reactivation proposals.

Staff Detail is a tabbed management profile. Overview presents the Staff and
linked Person identity while clearly separating login and contact email. Privacy
permissions remain read-only and are shown only when the operator has the
existing Privacy Administration read authority. History separates role,
invitation, Administrator approval and login-email records, and Activity shows
an authorized human-readable audit timeline. Available administrative actions
are grouped in one menu and remain governed by backend eligibility.

The following remain unavailable:
- existing Person selection and account reuse during new onboarding;
- invitation and delivery recovery controls.

Remaining unavailable workflows are approved future functionality, not current
operating instructions.

## Privacy and security boundaries

Staff Management will not administer privacy grants or restrictions. Those
changes remain in Privacy Administration.

When staff access is deactivated, individual privacy grants will be suspended
protectively. Reactivation will not restore them automatically. An authorized
Privacy Administrator must explicitly restore a suspended grant through the
existing governed process.

The backend foundation now keeps staff-access deactivation separate from
account disablement. Deactivation preserves global authentication
eligibility while removing CRM access. Account disablement invalidates account
credentials; enablement resumes retained active roles and active privacy
grants, but does not restore revoked roles, suspended grants, sessions, tokens,
invitations or proposals. The CRM now exposes separate backend-authorized
account disablement and enablement actions from Staff Detail. Disabled
accounts display retained roles as ineffective and require fresh
authentication after enablement.

Passwords, invitation tokens, reset tokens, invitation URLs and provider
payloads must never be displayed or recorded in ordinary staff workflows.

### Read-only privacy visibility

Staff Detail may show a read-only Privacy Permissions summary when the
operator already has Privacy Administration read authority. It distinguishes
permissions that are currently effective from stored role defaults, individual
grants, restrictions and suspended grants. A restriction overrides a grant,
and a suspended grant is not presented as restored. Disabled, pending or
otherwise ineligible accounts do not appear to have ordinary effective CRM
privacy permissions.

If the backend marks privacy information unavailable, the CRM hides all
capability and assignment details while keeping the rest of Staff Detail
usable. Authorized users can open the existing Privacy Administration view for
the selected Staff member. Privacy changes, approvals and restoration remain
exclusive to that governed interface.

When changing a role, the dialog can show a clearly labelled hypothetical
privacy impact preview. It reports current and proposed effective permissions,
gained or lost capabilities, retained restrictions, active grants that would be
suspended, and grants that are already suspended. The preview is informational
only and does not approve or apply a role or privacy change; Administrator
proposals still require their existing independent approval. When a role change
takes effect, active direct grants are suspended transactionally, while direct
restrictions remain effective.

Exceptional recovery for a person who has lost both credentials and registered
email remains a controlled technical procedure outside the normal Staff
Management screens.

## Former Staff reactivation

Former Staff reactivation reuses an already activated eligible Staff identity.
The operator selects Viewer, Manager or Administrator and supplies a reason.
Viewer and Manager access is restored immediately without issuing an invitation;
Administrator access remains subject to independent approval. Suspended privacy
grants are not restored automatically, and the staff member must sign in again.
This workflow is not a substitute for first-time Staff onboarding, which remains
invitation-backed.

## Current limitations

- Account actions require a mandatory reason; frontend visibility is not
  an authorization boundary.
- Active Staff accounts may expose `Send Password Reset Email`; the email is
  queued only to the registered login address and the account owner completes
  the existing secure password-recovery flow.
- Authorized Administrators may request a login-email change with a mandatory
  reason. The account owner must authenticate with the existing credentials and
  verify the new address. The Person contact email is not changed; sessions and
  credentials are revoked after completion. Staff-specific transactional-email
  templates must be configured before the action is available operationally.
- Activity and directory behavior is implemented but runtime verification is pending.
- Mutation actions remain subject to backend authorization, current-state validation and mandatory reasons.
- Historical API and CRM regression baselines are not Staff Management validation.

## Related documentation

- [API Staff Management architecture](../../elevate-mk-api/docs/STAFF_MANAGEMENT.md)
- [CRM Staff Management architecture](STAFF_MANAGEMENT.md)
- [Privacy and Permissions Business Guide](privacy-and-permissions-business-guide.md)
