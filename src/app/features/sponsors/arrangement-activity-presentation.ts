import { ArrangementActivityEvent } from '../../core/sponsors/sponsors.types';
import { AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditActor } from '../../shared/ui/audit-actor-presentation';

const ICONS = {
  add: 'M12 3v18M3 12h18',
  edit: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  remove: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  document: 'M6 3h9l3 3v15H6zM9 12h6M9 16h6',
  generic: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
} as const;

export function arrangementActivityTimeline(entry: ArrangementActivityEvent): AuditTimelineEvent {
  const operation = entry.action === 'EVENT_UPDATED' ? entry.label : entry.action;
  return {
    id: entry.id,
    event_type: entry.action,
    title: entry.label,
    occurred_at: entry.occurred_at,
    actor: formatAuditActor(entry.actor),
    changes: entry.fields.map(field => ({ label: safeLabel(field), to: 'Updated' })),
    icon_path: iconFor(operation),
    tone: toneFor(operation),
  };
}

function safeLabel(value: string): string {
  return value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, character => character.toUpperCase());
}

function iconFor(value: string): string {
  if (value.includes('DOCUMENT')) return ICONS.document;
  if (value.includes('REMOVED') || value.includes('CANCELLED') || value.includes('TERMINATED')) return ICONS.remove;
  if (value.includes('CREATED') || value.includes('ADDED')) return ICONS.add;
  if (value.includes('UPDATED') || value.includes('AMENDED') || value.includes('CONFIRMED') || value.includes('RENEWED')) return ICONS.edit;
  return ICONS.generic;
}

function toneFor(value: string): AuditTimelineEvent['tone'] {
  if (value.includes('REMOVED') || value.includes('CANCELLED') || value.includes('TERMINATED')) return 'danger';
  if (value.includes('CREATED') || value.includes('ADDED') || value.includes('CONFIRMED')) return 'success';
  return 'info';
}
