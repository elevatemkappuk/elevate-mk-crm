# Sponsor Management V1 — Business and User Guide

Status: Living staff guide for the current CRM implementation. Use
**sponsorship agreement** in business and CRM conversations. `SponsorshipArrangement`
is retained only as an internal technical identifier.

## Contents

- [1. Introduction](#1-introduction)
- [2. Understanding Sponsors](#2-understanding-sponsors)
- [3. Understanding sponsorship agreements](#3-understanding-sponsorship-agreements)
- [4. Roles and responsibilities](#4-roles-and-responsibilities)
- [5. Managing Sponsor profiles](#5-managing-sponsor-profiles)
- [6. Managing sponsorship agreements](#6-managing-sponsorship-agreements)
- [7. Financial sponsorship management](#7-financial-sponsorship-management)
- [8. Non-financial contributions](#8-non-financial-contributions)
- [9. Elevate commitments](#9-elevate-commitments)
- [10. Agreement documents](#10-agreement-documents)
- [11. Event and Event Series sponsorship](#11-event-and-event-series-sponsorship)
- [12. Public Sponsor recognition](#12-public-sponsor-recognition)
- [13. Sponsor Management dashboard](#13-sponsor-management-dashboard)
- [14. Activity and accountability](#14-activity-and-accountability)
- [15. Practical business scenarios](#15-practical-business-scenarios)
- [16. Frequently asked questions](#16-frequently-asked-questions)
- [17. Known limitations and future enhancements](#17-known-limitations-and-future-enhancements)
- [18. Related documentation](#18-related-documentation)

## 1. Introduction

Sponsor Management keeps a reliable record of who supports Elevate MK, what
each sponsorship agreement covers, what has been received or promised, and
which public recognition decisions have been made. V1 includes Sponsor profiles,
agreement lifecycle, financial and non-financial fulfilment, Elevate commitments,
protected documents and branding, Event recognition, historical recognition,
renewal history, activity history and dashboard reporting.

## 2. Understanding Sponsors

A Sponsor may be an individual or an organisation. A profile can be:

| CRM classification | Meaning |
| --- | --- |
| Prospective | No current or upcoming confirmed agreement has been established. |
| Upcoming | A confirmed agreement is scheduled to start. |
| Current | A confirmed agreement is currently effective. |
| Former | The Sponsor has a past agreement but no current qualifying agreement. |

Archiving a Sponsor removes it from active working lists and prevents new
profile or agreement activity that requires an active Sponsor. It does not
delete agreements, financial obligations, documents or historical recognition.
Restoration returns the profile to active management; it does not reactivate a
terminated or cancelled agreement.

One Sponsor can have several independent agreements, including overlapping
direct Event and inherited Event Series agreements.

## 3. Understanding sponsorship agreements

An agreement records a commercial relationship with a Sponsor. It can be:

- Financial: cash amount and payment tracking apply.
- Non-financial: goods or services are recorded, with optional estimated value.
- Mixed: cash and non-financial contributions are both recorded.
- Event-specific: applies to one Event.
- Event Series: can be inherited by eligible Events in that Series.
- Organisation-wide: applies at organisation scope and does not automatically
  become an individual Event sponsorship.

Agreement dates define when a confirmed agreement is scheduled or effective.
An open-ended agreement has no end date. The CRM distinguishes persisted
workflow state from date-derived effective status:

| Status | Meaning |
| --- | --- |
| Draft | Being prepared; it is not a confirmed public-recognition source. |
| Scheduled | Confirmed, with a future start date. |
| Active | Confirmed and currently within its effective dates. |
| Ended | Its confirmed end date has passed. |
| Terminated | Explicitly ended early by an authorised lifecycle action. |
| Cancelled | Explicitly cancelled and no longer eligible as an active agreement. |

## 4. Roles and responsibilities

The CRM uses three staff role categories, with capabilities projected by the
backend:

- Administrators manage Sponsor and agreement records, private information,
  lifecycle actions, recognition controls, documents and historical corrections
  where the backend permits them.
- Managers manage the operational Sponsor and agreement workflows available to
  their capabilities, including justified lifecycle and recognition actions.
- Viewers receive read-only, privacy-filtered projections. They do not mutate
  records or see restricted financial terms, private agreement contents or
  protected documents.

The visible CRM control is only a convenience. The backend rechecks role,
capability, record scope, lifecycle eligibility and expected revision for every
protected operation.

## 5. Managing Sponsor profiles

1. Open Sponsor Management and search the Sponsor directory.
2. Review the identity, classification, current agreements and activity before
   creating or editing information.
3. When a duplicate warning appears, review the existing profile before
   continuing.
4. Use Edit Sponsor to update permitted profile fields. Save only when valid
   changes are present.
5. Use the branding area to upload, replace or remove the current logo. Logos
   preserved for completed Events remain unchanged when current branding is
   removed.
6. Review agreement history and activity history for accountability.
7. Archive only when the Sponsor should leave active working lists. Supply the
   required reason. Restore from the archived profile when active management is
   appropriate.

Archival is not deletion. Existing agreements and obligations remain available
to authorised staff.

## 6. Managing sponsorship agreements

### Create and confirm

1. Choose Add agreement from the agreements directory, Sponsor profile or
   Event/Event Series sponsorship workspace.
2. Complete the required Sponsor, scope, dates, contribution type and terms.
3. Save the agreement as a Draft.
4. Review the draft and use Confirm agreement when the terms are approved.

Creating an agreement does not automatically authorise public recognition.

### Amend

Use Amend agreement for a justified change to a confirmed agreement. Enter the
changed terms and a meaningful reason. The original activity remains in the
history; the amendment does not create a new agreement identity.

### Renew

Use Renew agreement for an eligible confirmed Active or Ended agreement. The
CRM creates a separate Draft renewal, preserves the source agreement, resets
received amount to zero and keeps public recognition Private until separately
confirmed and authorised. A renewal does not transfer payments or overwrite the
original agreement.

### Terminate or cancel

- Terminate agreement when a confirmed agreement must end early. Existing
  obligations, documents, history and payments remain recorded.
- Cancel agreement when the agreement should not proceed or remain active.
  Cancellation does not automatically waive outstanding obligations or refund
  payments.

Both operations require a reason and are protected by permissions and current
revision checks. Use the comparison below when choosing an action:

| Operation | Changes original agreement? | Creates a new agreement? | Recognition consequence |
| --- | --- | --- | --- |
| Amendment | Yes, with preserved history | No | Does not automatically authorise recognition. |
| Renewal | No | Yes, separate Draft | New agreement starts Private. |
| Termination | Ends early | No | Public recognition is evaluated independently. |
| Cancellation | Cancels lifecycle | No | Public recognition is not implied. |

## 7. Financial sponsorship management

The CRM displays authorised GBP values using two decimal places:

- Agreed amount: the financial amount agreed for the agreement.
- Received amount: the cumulative amount recorded as received.
- Outstanding amount: the backend-derived remaining balance.
- Payment due date: the inclusive date by which payment is due under the
  approved business rule.
- Payment status: a backend projection such as Agreed, Partially paid, Paid or
  Overdue.

Example: an agreement of £10,000 with £2,000 received has £8,000 outstanding.
If £10,000 is received, the outstanding balance is £0.00. An estimated
non-financial contribution is not cash income and is not added to cash totals.

The dashboard and agreement detail page use backend-authoritative calculations.
Termination and cancellation preserve recorded obligations. A Viewer may see
safe status information without seeing restricted amounts.

## 8. Non-financial contributions

Record contributions such as photography, catering, venue provision or
professional services against the agreement. An estimated value may help staff
understand the contribution but remains separate from cash sponsorship totals.
Contribution fulfilment status tracks whether the agreed item has been
received. A Mixed agreement can contain both financial and non-financial
information.

## 9. Elevate commitments

Elevate commitments are obligations Elevate MK agrees to provide to a Sponsor,
such as promotional recognition or agreed benefits. They have descriptions,
dates and fulfilment status. They are different from Sponsor contributions:
contributions come from the Sponsor; commitments are supplied by Elevate MK.

## 10. Agreement documents

Authorised staff can upload and manage private PDF agreement documents from the
agreement detail page. Access is restricted to the agreement's authorised CRM
projection and parent record. Removal from the active document list preserves
historical auditability where supported.

The feature is document storage and retrieval, not an electronic-signature
platform. It does not certify signatures or replace the organisation's approved
contract process.

## 11. Event and Event Series sponsorship

An Event can have a direct sponsorship agreement. An Event Series can have a
Series agreement that is inherited by eligible Events. The same Sponsor may
have both a direct Event agreement and an inherited Series agreement; both
commercial agreements remain visible and independent.

Recognition is deduplicated by Sponsor for public presentation, but hiding one
source does not remove recognition supported by another eligible authorised
source. Excluding an inherited Series source applies to that Event only and is
not the same as hiding recognition. Reinstatement restores the inherited
relationship subject to the normal rules.

Organisation-wide agreements do not automatically become Event sponsorships.
Event publication and recognition authorisation are separate decisions. An
unpublished Event can show staff recognition controls while public visibility
remains unavailable.

## 12. Public Sponsor recognition

Agreements are private by default. Explicit authorisation is required before a
Sponsor can be publicly recognised, and commercial terms are not exposed by
the public recognition projection.

Staff may have separate actions to authorise recognition, withdraw it, hide it
for one Event, restore it, exclude inherited sponsorship or reinstate it. These
actions preserve the commercial agreement and use independent revisions and
audit reasons.

Historical recognition is captured when an eligible Event is completed. The
historical record preserves the relevant Sponsor identity, branding evidence,
ordering, publication facts and contributing source agreements. Retrospective
authorisation, withdrawal and historical correction are separate controlled
workflows. Older records may contain less structured audit evidence; staff
should not infer or recreate missing historical facts.

The secure public recognition API is distinct from how mobile or Community
applications present recognition. Those application surfaces are outside this
CRM V1 guide.

## 13. Sponsor Management dashboard

The dashboard provides backend-calculated Sponsor and agreement summaries for
supported periods, including current year, selected year, all time and an
inclusive custom date range where available to the staff role. Depending on
authorization it can show:

- Sponsor counts and classifications.
- Agreement counts by status, scope and contribution type.
- Agreed, received and outstanding financial totals.
- Expiring agreements and overdue obligations.
- Non-financial contribution and fulfilment summaries.
- Elevate commitment information.

Viewer projections intentionally omit restricted commercial and financial
aggregates. Dashboard values should be interpreted as management projections,
not a replacement for accounting or a payment transaction ledger.

## 14. Activity and accountability

Important operations record the acting staff member, time, operation, reason
where required and status transition where the persisted audit evidence
supports it. Newer amendments and lifecycle operations expose more structured
before/after information than legacy rows.

Sponsor and agreement timelines use safe projections. Reasons, financial values
and private details are shown only to authorised staff. Older audit records are
not rewritten and missing evidence is not reconstructed. Renewal history links
verified predecessor and successor agreements without treating a renewal as an
amendment to the source agreement.

## 15. Practical business scenarios

The examples below are illustrative and use fictional values.

1. **Prospective Sponsor:** “North Star Arts” is created with no agreement and
   appears as Prospective.
2. **Financial Event sponsorship:** “Green Orchard Ltd” confirms a £5,000 Event
   agreement. It remains private until recognition is separately authorised.
3. **Non-financial contribution:** “Bright Lens Studio” provides event
   photography with an estimated value of £1,200; it is not cash income.
4. **Mixed agreement:** “Harbour Foods” provides £2,000 and catering. Cash and
   fulfilment details remain separate.
5. **Event Series:** “North Star Arts” sponsors a Series. Eligible Events can
   inherit the relationship, while a direct Event agreement remains independent.
6. **Partial payment:** A £10,000 agreement with £2,000 received shows £8,000
   outstanding and a partial-payment status.
7. **Renewal:** A £10,000 agreement is renewed into a new Draft for £12,000.
   The source remains unchanged and the new agreement starts with £0 received.
8. **Early termination:** A confirmed agreement ends early, but its recorded
   obligation and history remain available.
9. **Cancellation:** An agreement is cancelled before it proceeds; existing
   records are retained and obligations are not automatically refunded.
10. **Archive and restore:** A Sponsor is archived to stop active management and
    later restored without reactivating old terminated agreements.
11. **Historical recognition:** A completed eligible Event retains the Sponsor
    name, approved historical branding and contributing source references.

## 16. Frequently asked questions

**Can one Sponsor have multiple agreements?** Yes. Agreements are independent,
including overlapping direct Event and inherited Event Series agreements.

**Does creating an agreement automatically publish the Sponsor?** No. Agreement
creation and public recognition authorisation are separate.

**What is the difference between an Active Sponsor and an Active agreement?**
Sponsor classification summarizes the Sponsor's agreement position. Agreement
status applies to one agreement and its dates/lifecycle.

**Does terminating an agreement remove outstanding financial obligations?** No.
Recorded obligations and financial history remain.

**Can a cancelled agreement be reactivated?** Not through the current standard
agreement lifecycle controls. Follow the approved business process for a new
agreement if sponsorship is required again.

**Does renewal overwrite the original agreement?** No. Renewal creates a
separate Draft and preserves the source agreement.

**Can an archived Sponsor be restored?** Yes, where the authorised restoration
workflow permits it. Restoration does not reactivate terminated or cancelled
agreements.

**Does hiding recognition cancel a sponsorship?** No. It changes public
recognition eligibility for the selected source and Event only.

**Can a Viewer see private financial information?** No. Viewer projections are
privacy-filtered by the backend.

**Does an estimated contribution value count as cash income?** No.

**Can agreements be electronically signed in the CRM?** No. Agreement documents
can be stored privately, but the CRM is not an electronic-signature platform.

## 17. Known limitations and future enhancements

The following are intentionally outside the current V1 scope or require a
separate approved project:

- Mobile and Community public-recognition presentation.
- Sponsorship packages and tiers.
- Advanced sales pipelines.
- A detailed payment transaction ledger.
- Automated reminders.
- Sponsor-to-Person identity linking.
- Automatic/scheduled Event completion; manual completion and historical
  capture are separate implemented workflows.

No future enhancement listed here has a committed delivery date.

## 18. Related documentation

- [Sponsor Management frontend technical documentation](sponsor-management-frontend.md)
- [Sponsor Management terminology](sponsor-management-terminology.md)
- [CRM UI foundation](ui-foundation.md)
- [CRM GDPR guide](GDPR.md)
- [Backend Sponsor Management documentation](../../elevate-mk-api/docs/SPONSOR_MANAGEMENT.md)
- [Backend API documentation](../../elevate-mk-api/docs/API.md)
