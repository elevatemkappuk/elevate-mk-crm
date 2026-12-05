import { VenueActivity } from '../../core/venues/venue.types';
import { AuditTimelineChange, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';

const ICON = {
  add: 'M12 3v18M3 12h18',
  edit: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  layout: 'M4 5h16v14H4zM4 10h16M10 5v14',
  facility: 'M4 5h16v14H4zM8 9h8M8 13h5',
  rate: 'M12 3v18M17 7.5C17 6.1 15 5 12 5S7 6.1 7 7.5 9 10 12 10s5 1.1 5 2.5S15 15 12 15s-5-1.1-5-2.5',
  contact: 'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7.5-7v6m3-3h-6',
  photo: 'M4 5h16v14H4zM7 15l3-3 2 2 2-2 3 3M8 9h.01',
  remove: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  restore: 'M4 12a8 8 0 1 0 2.3-5.6M4 5v5h5',
  lifecycle: 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z',
  generic: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
} as const;

const LABELS: Record<string, string> = {
  VENUE_CREATED: 'Venue created', VENUE_UPDATED: 'Venue updated', VENUE_ARCHIVED: 'Venue archived',
  VENUE_RESTORED: 'Venue restored', VENUE_DEACTIVATED: 'Venue deactivated', VENUE_REACTIVATED: 'Venue reactivated',
  VENUE_SPACE_CREATED: 'Space created', VENUE_SPACE_UPDATED: 'Space updated', VENUE_SPACE_ARCHIVED: 'Space archived',
  VENUE_SPACE_RESTORED: 'Space restored', VENUE_SPACE_DEACTIVATED: 'Space deactivated', VENUE_SPACE_REACTIVATED: 'Space reactivated',
  VENUE_LAYOUT_UPDATED: 'Layout updated', VENUE_LAYOUT_REMOVED: 'Layout removed', VENUE_SPACE_LAYOUT_UPDATED: 'Space layout updated',
  VENUE_SPACE_LAYOUT_REMOVED: 'Space layout removed', VENUE_RATE_UPDATED: 'Hire rate updated', VENUE_SPACE_RATE_UPDATED: 'Space hire rate updated',
  FACILITY_ASSIGNED: 'Facility added', FACILITY_REACTIVATED: 'Facility restored', FACILITY_DEFINITION_UPDATED: 'Facility updated',
  VENUE_CONTACT_UPDATED: 'Contact updated', PHOTO_UPLOADED: 'Photograph uploaded', PHOTO_COVER_REPLACED: 'Cover photograph replaced',
  PHOTO_REPLACED: 'Photograph replaced', PHOTO_UPDATED: 'Photograph details updated', PHOTO_COVER_REMOVED: 'Cover photograph removed',
  PHOTO_REMOVED: 'Photograph removed', PHOTO_GALLERY_REORDERED: 'Photograph order updated', CATALOGUE_BULK_ASSIGNED: 'Facilities updated',
};

export function venueActivityTimeline(entry: VenueActivity): AuditTimelineEvent {
  const action = entry.metadata?.operation || entry.action;
  return {
    id: entry.id, event_type: entry.action, title: LABELS[action] || safeActionLabel(action), occurred_at: entry.occurred_at,
    actor: entry.actor_id ? 'Staff member' : 'System activity', changes: projectChanges(entry),
    reason: entry.metadata?.reason_provided ? 'Reason recorded' : null, outcome: safeOutcome(entry.metadata?.outcome),
    icon_path: iconFor(action), tone: toneFor(action),
  };
}

function safeActionLabel(action: string): string {
  const normalized = action.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return normalized ? normalized.replace(/^\w/, value => value.toUpperCase()) : 'Activity recorded';
}

function projectChanges(entry: VenueActivity): AuditTimelineChange[] {
  return Object.keys(entry.changes || {}).map(field => ({ label: field.replace(/[_-]+/g, ' ').replace(/^\w/, value => value.toUpperCase()), to: 'Updated' }));
}

function safeOutcome(value?: string): string | null {
  if (!value || ['SUCCESS', 'SUCCEEDED', 'COMPLETED', 'SUCCESSFUL'].includes(value.toUpperCase())) return null;
  return safeActionLabel(value);
}

function iconFor(action: string): string {
  if (action.includes('PHOTO')) return action.includes('REMOVED') ? ICON.remove : action.includes('RESTORED') ? ICON.restore : ICON.photo;
  if (action.includes('LAYOUT')) return action.includes('REMOVED') ? ICON.remove : ICON.layout;
  if (action.includes('FACILITY') || action.includes('CATALOGUE')) return action.includes('REACTIVATED') ? ICON.restore : ICON.facility;
  if (action.includes('RATE')) return ICON.rate;
  if (action.includes('CONTACT')) return ICON.contact;
  if (action.includes('ARCHIVED') || action.includes('RESTORED') || action.includes('ACTIVATED')) return ICON.lifecycle;
  if (action.includes('CREATED')) return ICON.add;
  if (action.includes('UPDATED')) return ICON.edit;
  return ICON.generic;
}

function toneFor(action: string): AuditTimelineEvent['tone'] {
  if (action.includes('REMOVED') || action.includes('ARCHIVED')) return 'danger';
  if (action.includes('RESTORED') || action.includes('CREATED') || action.includes('REACTIVATED')) return 'success';
  return 'info';
}
