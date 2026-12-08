import { SponsorActivityEvent } from '../../core/sponsors/sponsors.types';
import { AuditTimelineChange, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditActor } from '../../shared/ui/audit-actor-presentation';

const ICON = {
  add: 'M12 3v18M3 12h18',
  edit: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  branding: 'M4 5h16v14H4zM7 15l3-3 2 2 2-2 3 3M8 9h.01',
  remove: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  lifecycle: 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z',
  generic: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
} as const;

const LABELS: Record<string, string> = {
  SPONSOR_CREATED: 'Sponsor created', EVENT_CREATED: 'Sponsor created', EVENT_UPDATED: 'Sponsor updated', SPONSOR_UPDATED: 'Sponsor updated',
  SPONSOR_ARCHIVED: 'Sponsor archived', SPONSOR_RESTORED: 'Sponsor restored',
  SPONSOR_BRANDING_UPLOADED: 'Logo uploaded', SPONSOR_BRANDING_REPLACED: 'Logo replaced',
  SPONSOR_BRANDING_METADATA_UPDATED: 'Logo details updated', SPONSOR_BRANDING_REMOVED: 'Logo removed',
};

export function sponsorActivityTimeline(entry: SponsorActivityEvent): AuditTimelineEvent {
  const action = entry.metadata?.operation || entry.action;
  return {
    id: entry.id,
    event_type: entry.action,
    title: LABELS[action] || safeLabel(action),
    occurred_at: entry.occurred_at,
    actor: formatAuditActor(entry.actor),
    changes: projectChanges(entry),
    reason: entry.metadata?.reason_provided ? 'Reason recorded' : null,
    outcome: safeOutcome(entry.metadata?.outcome),
    icon_path: iconFor(action),
    tone: toneFor(action),
  };
}

function projectChanges(entry: SponsorActivityEvent): AuditTimelineChange[] {
  const fields = entry.metadata?.fields?.length ? entry.metadata.fields : Object.keys(entry.changes || {});
  return fields.map(field => ({ label: safeLabel(field), to: 'Updated' }));
}

function safeLabel(value: string): string {
  const normalized = value.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return normalized ? normalized.replace(/^\w/, character => character.toUpperCase()) : 'Activity recorded';
}

function safeOutcome(value?: string): string | null {
  if (!value || ['SUCCESS', 'SUCCEEDED', 'COMPLETED', 'SUCCESSFUL'].includes(value.toUpperCase())) return null;
  return safeLabel(value);
}

function iconFor(action: string): string {
  if (action.includes('BRANDING')) return action.includes('REMOVED') ? ICON.remove : ICON.branding;
  if (action.includes('ARCHIVED') || action.includes('RESTORED')) return ICON.lifecycle;
  if (action.includes('CREATED')) return ICON.add;
  if (action.includes('UPDATED')) return ICON.edit;
  return ICON.generic;
}

function toneFor(action: string): AuditTimelineEvent['tone'] {
  if (action.includes('REMOVED') || action.includes('ARCHIVED')) return 'danger';
  if (action.includes('RESTORED') || action.includes('CREATED')) return 'success';
  return 'info';
}
