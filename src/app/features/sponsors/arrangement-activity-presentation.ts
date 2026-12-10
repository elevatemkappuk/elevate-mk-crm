import { ArrangementActivityEvent } from '../../core/sponsors/sponsors.types';
import { AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditActor } from '../../shared/ui/audit-actor-presentation';
import { formatGbp } from '../../shared/ui/crm-currency-format';

const ICONS = {
  add: 'M12 3v18M3 12h18',
  edit: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  remove: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  circleStop: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9h6v6H9z',
  circleX: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3 6 6 6m0-6-6 6',
  document: 'M6 3h9l3 3v15H6zM9 12h6M9 16h6',
  check: 'm5 12 4 4L19 6',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'm3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-3.2 3.7M6.2 6.2C3.6 8 2 12 2 12s3.5 6 10 6a10.6 10.6 0 0 0 3.2-.5',
  generic: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
  refresh: 'M3 12a9 9 0 0 1 15.4-6.4L21 8M21 8V3m0 5h-5M21 12a9 9 6.4L3 16M3 16v5m0-5h5',
} as const;

export function arrangementActivityTimeline(entry: ArrangementActivityEvent): AuditTimelineEvent {
  const operation = entry.action === 'EVENT_UPDATED' ? entry.label : entry.action;
  return {
    id: entry.id,
    event_type: entry.action,
    title: entry.label,
    occurred_at: entry.occurred_at,
    actor: formatAuditActor(entry.actor),
    target: entry.context?.related_arrangement ? `Agreement #${entry.context.related_arrangement.id}` : entry.context?.event_name || entry.context?.arrangement_label || null,
    target_label: entry.context?.related_arrangement ? 'Related agreement' : entry.context?.event_name ? 'Event' : entry.context?.arrangement_label ? 'Agreement' : undefined,
    target_url: entry.context?.related_arrangement ? `/sponsorship-arrangements/${entry.context.related_arrangement.id}` : null,
    changes: activityChanges(entry),
    reason: entry.reason || null,
    status_before: entry.status_before,
    status_after: entry.status_after,
    icon_path: iconFor(operation, entry.status_after),
    tone: toneFor(operation),
  };
}

function activityChanges(entry: ArrangementActivityEvent): AuditTimelineEvent['changes'] {
  const persisted = entry.changes ?? {};
  const hasStatusTransition = Boolean(entry.status_before || entry.status_after);
  const operation = `${entry.action} ${entry.label}`.toUpperCase();
  const lifecycleOperation = ['CONFIRMED', 'TERMINATED', 'CANCELLED'].some(value => operation.includes(value));
  const renewalOperation = operation.includes('RENEWED');
  const omitLifecycleField = (field: string) => renewalOperation || ((hasStatusTransition || lifecycleOperation) && ['status', 'reason'].includes(field));
  const actual = Object.entries(persisted).filter(([field]) => !omitLifecycleField(field)).filter(([, change]) => change && (change.from !== undefined || change.to !== undefined));
  if (actual.length) {
    return actual.map(([field, change]) => ({
      label: safeLabel(field),
      ...(change.from !== undefined ? { from: displayChangeValue(field, change.from) } : {}),
      ...(change.to !== undefined ? { to: displayChangeValue(field, change.to) } : {}),
    }));
  }
  return entry.fields.filter(field => !omitLifecycleField(field)).map(field => ({ label: safeLabel(field), to: 'Updated' }));
}

function displayChangeValue(field: string, value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  if (field === 'agreed_amount' || field === 'received_amount') return formatGbp(value);
  if (field === 'contribution_type') {
    return value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, character => character.toUpperCase());
  }
  return value;
}

function safeLabel(value: string): string {
  return value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, character => character.toUpperCase());
}

function iconFor(value: string, statusAfter?: string | null): string {
  const normalized = value.toUpperCase();
  if (normalized.includes('RENEWED')) return ICONS.refresh;
  if (normalized.includes('PUBLIC_RECOGNITION_AUTHORIZED') || normalized.includes('PUBLIC RECOGNITION AUTHORISED') || normalized.includes('HISTORICAL_RECOGNITION_PUBLISHED') || normalized.includes('CONFIRMED')) return ICONS.check;
  if (normalized.includes('PUBLIC_RECOGNITION_WITHDRAWN') || normalized.includes('PUBLIC RECOGNITION WITHDRAWN') || normalized.includes('HISTORICAL_RECOGNITION_WITHDRAWN')) return ICONS.eyeOff;
  if (normalized.includes('SUPPRESSION') || normalized.includes('HIDING')) return statusAfter === 'VISIBLE' ? ICONS.eye : ICONS.eyeOff;
  if (normalized.includes('EXCLUSION')) return statusAfter === 'INCLUDED' ? ICONS.eye : ICONS.remove;
  if (normalized.includes('DOCUMENT')) return ICONS.document;
  if (normalized.includes('TERMINATED')) return ICONS.circleStop;
  if (normalized.includes('CANCELLED')) return ICONS.circleX;
  if (normalized.includes('REMOVED')) return ICONS.remove;
  if (normalized.includes('CREATED') || normalized.includes('ADDED')) return ICONS.add;
  if (normalized.includes('UPDATED') || normalized.includes('AMENDED') || normalized.includes('RENEWED')) return ICONS.edit;
  return ICONS.generic;
}

function toneFor(value: string): AuditTimelineEvent['tone'] {
  const normalized = value.toUpperCase();
  if (normalized.includes('REMOVED') || normalized.includes('CANCELLED') || normalized.includes('TERMINATED')) return 'danger';
  if (normalized.includes('CREATED') || normalized.includes('ADDED') || normalized.includes('CONFIRMED') || normalized.includes('AUTHORISED')) return 'success';
  return 'info';
}
