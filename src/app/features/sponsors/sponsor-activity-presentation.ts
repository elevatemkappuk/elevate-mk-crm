import { SponsorActivityEvent } from '../../core/sponsors/sponsors.types';
import { AuditTimelineChange, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditActor } from '../../shared/ui/audit-actor-presentation';
import { formatGbp } from '../../shared/ui/crm-currency-format';

const ICON = {
  add: 'M12 3v18M3 12h18',
  edit: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  branding: 'M4 5h16v14H4zM7 15l3-3 2 2 2-2 3 3M8 9h.01',
  remove: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  lifecycle: 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z',
  archive: 'M3 7h18v13H3zM3 7l2-4h14l2 4M9 12h6',
  archiveRestore: 'M12 3v8m0 0-3-3m3 3 3-3M5 12v8h14v-8',
  check: 'm5 12 4 4L19 6',
  circleStop: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9h6v6H9z',
  circleX: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0-18Zm-3 6 6 6m0-6-6 6',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'm3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-3.2 3.7M6.2 6.2C3.6 8 2 12 2 12s3.5 6 10 6a10.6 10.6 0 0 0 3.2-.5',
  generic: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
  refresh: 'M3 12a9 9 0 0 1 15.4-6.4L21 8M21 8V3m0 5h-5M21 12a9 9 6.4L3 16M3 16v5m0-5h5',
} as const;

const LABELS: Record<string, string> = {
  SPONSOR_CREATED: 'Sponsor created', EVENT_CREATED: 'Sponsor created', EVENT_UPDATED: 'Sponsor updated', SPONSOR_UPDATED: 'Sponsor updated',
  SPONSOR_ARCHIVED: 'Sponsor archived', SPONSOR_RESTORED: 'Sponsor restored',
  EVENT_ARCHIVED: 'Sponsor archived', EVENT_RESTORED: 'Sponsor restored',
  SPONSOR_BRANDING_UPLOADED: 'Logo uploaded', SPONSOR_BRANDING_REPLACED: 'Logo replaced',
  SPONSOR_BRANDING_METADATA_UPDATED: 'Logo details updated', SPONSOR_BRANDING_REMOVED: 'Logo removed',
  SPONSOR_ARRANGEMENT_CREATED: 'Arrangement created', SPONSOR_ARRANGEMENT_DRAFT_UPDATED: 'Draft arrangement updated',
  SPONSOR_ARRANGEMENT_CONFIRMED: 'Arrangement confirmed', SPONSOR_ARRANGEMENT_AMENDED: 'Arrangement amended',
  SPONSOR_ARRANGEMENT_TERMINATED: 'Arrangement terminated', SPONSOR_ARRANGEMENT_CANCELLED: 'Arrangement cancelled',
  SPONSOR_ARRANGEMENT_RENEWED: 'Arrangement renewed',
  SPONSOR_ARRANGEMENT_PUBLIC_RECOGNITION_AUTHORIZED: 'Public recognition authorised',
  SPONSOR_ARRANGEMENT_PUBLIC_RECOGNITION_WITHDRAWN: 'Public recognition withdrawn',
  SPONSOR_ARRANGEMENT_CONTRIBUTION_CREATED: 'Non-financial contribution added',
  SPONSOR_ARRANGEMENT_CONTRIBUTION_UPDATED: 'Non-financial contribution updated',
  SPONSOR_ARRANGEMENT_COMMITMENT_CREATED: 'Elevate commitment added',
  SPONSOR_ARRANGEMENT_COMMITMENT_UPDATED: 'Elevate commitment updated',
  SPONSOR_AGREEMENT_DOCUMENT_UPLOADED: 'Agreement document uploaded',
  SPONSOR_AGREEMENT_DOCUMENT_REPLACED: 'Agreement document replaced',
  SPONSOR_AGREEMENT_DOCUMENT_METADATA_UPDATED: 'Agreement document details updated',
  SPONSOR_AGREEMENT_DOCUMENT_REMOVED: 'Agreement document removed',
  INHERITANCE_EXCLUSION_UPDATED: 'Recognition inheritance updated',
  RECOGNITION_SUPPRESSION_UPDATED: 'Recognition hiding updated',
  HISTORICAL_RECOGNITION_PUBLISHED: 'Historical recognition authorised',
  HISTORICAL_RECOGNITION_WITHDRAWN: 'Historical recognition withdrawn',
  HISTORICAL_RECOGNITION_CORRECTED: 'Historical recognition corrected',
};

export function sponsorActivityTimeline(entry: SponsorActivityEvent): AuditTimelineEvent {
  const action = entry.metadata?.operation || entry.action;
  return {
    id: entry.id,
    event_type: entry.action,
    title: LABELS[action] || safeLabel(action),
    occurred_at: entry.occurred_at,
    actor: formatAuditActor(entry.actor),
    target: targetLabel(entry),
    target_label: targetContextLabel(entry),
    target_url: entry.context?.renewed_from ? `/sponsorship-arrangements/${entry.context.renewed_from.id}` : null,
    changes: projectChanges(entry),
    reason: entry.reason || (entry.metadata?.reason_provided ? 'Reason recorded' : null),
    outcome: safeOutcome(entry.metadata?.outcome),
    icon_path: iconFor(action, entry.status_after),
    tone: toneFor(action),
    status_before: entry.status_before,
    status_after: entry.status_after,
  };
}

function projectChanges(entry: SponsorActivityEvent): AuditTimelineChange[] {
  const operation = entry.metadata?.operation || entry.action;
  if ([
    'SPONSOR_ARRANGEMENT_RENEWED',
  ].includes(operation)) return [];
  const hasStatusTransition = Boolean(entry.status_before || entry.status_after);
  const lifecycleOperation = [
    'SPONSOR_ARRANGEMENT_CONFIRMED', 'SPONSOR_ARRANGEMENT_TERMINATED',
    'SPONSOR_ARRANGEMENT_CANCELLED', 'SPONSOR_ARCHIVED', 'SPONSOR_RESTORED',
    'EVENT_ARCHIVED', 'EVENT_RESTORED',
  ].includes(operation);
  const fields = (entry.metadata?.fields?.length ? entry.metadata.fields : Object.keys(entry.changes || {}))
    .filter(field => !((hasStatusTransition || lifecycleOperation) && ['status', 'is_archived', 'reason'].includes(field)));
  return fields.map(field => {
    const change = entry.changes?.[field];
    const hasFrom = change && Object.prototype.hasOwnProperty.call(change, 'from');
    const hasTo = change && Object.prototype.hasOwnProperty.call(change, 'to');
    return {
      label: safeLabel(field),
      ...(hasFrom ? { from: displayChangeValue(field, change.from) } : {}),
      ...(hasTo ? { to: displayChangeValue(field, change.to) } : { to: 'Updated' }),
    };
  });
}

function displayChangeValue(field: string, value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  if (field === 'agreed_amount' || field === 'received_amount' || field === 'estimated_value_gbp') return formatGbp(value);
  return value;
}

function targetContextLabel(entry: SponsorActivityEvent): string {
  if (entry.context?.renewed_from) return 'Renewed from';
  if (entry.context?.event_name) return 'Event';
  return entry.context?.arrangement_label || 'Context';
}

function targetLabel(entry: SponsorActivityEvent): string | null {
  const context = entry.context;
  if (!context) return null;
  if (context.renewed_from) return `Arrangement #${context.renewed_from.id}`;
  if (context.event_name && context.arrangement_label) return `${context.event_name} · ${context.arrangement_label}`;
  return context.event_name || context.arrangement_label || null;
}

function safeLabel(value: string): string {
  const normalized = value.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return normalized ? normalized.replace(/^\w/, character => character.toUpperCase()) : 'Activity recorded';
}

function safeOutcome(value?: string): string | null {
  if (!value || ['SUCCESS', 'SUCCEEDED', 'COMPLETED', 'SUCCESSFUL'].includes(value.toUpperCase())) return null;
  return safeLabel(value);
}

function iconFor(action: string, statusAfter?: string | null): string {
  if (action.includes('RENEWED')) return ICON.refresh;
  if (action.includes('TERMINATED')) return ICON.circleStop;
  if (action.includes('CANCELLED')) return ICON.circleX;
  if (action.includes('PUBLIC_RECOGNITION_AUTHORIZED') || action.includes('HISTORICAL_RECOGNITION_PUBLISHED')) return ICON.check;
  if (action.includes('PUBLIC_RECOGNITION_WITHDRAWN') || action.includes('HISTORICAL_RECOGNITION_WITHDRAWN')) return ICON.eyeOff;
  if (action.includes('SUPPRESSION')) return statusAfter === 'VISIBLE' ? ICON.eye : ICON.eyeOff;
  if (action.includes('EXCLUSION')) return statusAfter === 'INCLUDED' ? ICON.eye : ICON.lifecycle;
  if (action.includes('CONFIRMED')) return ICON.check;
  if (action.includes('CORRECTED')) return ICON.edit;
  if (action.includes('BRANDING')) return action.includes('REMOVED') ? ICON.remove : ICON.branding;
  if (action.includes('ARCHIVED')) return ICON.archive;
  if (action.includes('RESTORED')) return ICON.archiveRestore;
  if (action.includes('CREATED')) return ICON.add;
  if (action.includes('UPDATED')) return ICON.edit;
  return ICON.generic;
}

function toneFor(action: string): AuditTimelineEvent['tone'] {
  if (action.includes('REMOVED') || action.includes('ARCHIVED')) return 'danger';
  if (action.includes('RESTORED') || action.includes('CREATED')) return 'success';
  return 'info';
}
