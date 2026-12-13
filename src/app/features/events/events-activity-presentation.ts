import { EventActivity } from '../../core/events/events.types';
import { formatAuditValue } from '../../shared/ui/audit-presentation';
import { AuditTimelineChange, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';

type ParentKind = 'event' | 'series';

const MEDIA_FIELDS: Readonly<Record<string, string>> = {
  title: 'Title', caption: 'Caption', access_mode: 'Access level', display_order: 'Gallery position',
  alternative_text: 'Alternative text', cover: 'Cover image',
};
const PARENT_FIELDS: Readonly<Record<string, string>> = {
  name: 'Name', title: 'Title', short_description: 'Short description', format: 'Format',
  start_at: 'Start date', end_at: 'End date', timezone: 'Timezone', location_name: 'Location',
  visibility: 'Visibility', status: 'Status', publication_status: 'Publication status',
  is_archived: 'Archived', first_published_at: 'First published', publication_at: 'Scheduled publication',
  first_start_at: 'First occurrence', default_duration_minutes: 'Duration', generation_mode: 'Generation mode',
  generation_until: 'Generation until', rolling_horizon_days: 'Rolling horizon', is_active: 'Active',
  category: 'Category', venue: 'Venue',
};

const ICON = {
  plus: 'M12 3v18M3 12h18',
  pencil: 'm14 6 4 4-8 8H6v-4l8-8Zm0 0 2-2 4 4-2 2',
  check: 'M5 12 9 16 19 6',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3',
  replace: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  access: 'M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3',
  reorder: 'M4 8h15m0 0-4-4m4 4-4 4M20 16H5m0 0 4 4m-4-4 4-4',
  clock: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
  archive: 'M4 7h16v13H4zM8 7V4h8v3',
  restore: 'M4 12a8 8 0 1 0 2.3-5.6M4 5v5h5',
  cancel: 'M6 6l12 12M18 6 6 18',
};

export function eventActivityTimeline(entry: EventActivity, parent: ParentKind): AuditTimelineEvent {
  const isMedia = entry.entity_type === 'EventMedia';
  const isAgenda = entry.entity_type === 'EventAgenda' || entry.entity_type === 'EventAgendaItem';
  const title = isMedia ? mediaTitle(entry) : isAgenda ? agendaTitle(entry) : parentTitle(entry, parent);
  const lifecycleBefore = structuredValue(entry.previous_values, 'previous_lifecycle');
  const lifecycleAfter = structuredValue(entry.resulting_values, 'new_lifecycle');
  const participant = entry.participant;
  const overrideTitle = entry.action === 'EVENT_REGISTRATION_OVERRIDE' ? registrationOverrideTitle(entry) : null;
  return {
    id: entry.id,
    event_type: entry.action,
    title: overrideTitle || entry.operation_title || title,
    occurred_at: entry.occurred_at,
    actor: entry.actor_name || 'System',
    ...(participant ? { target: participant.name, target_label: 'Participant', target_url: `/people/${participant.id}` } : {}),
    reason: entry.override_justification || formatActivityReason(entry.reason),
    ...(isMedia && entry.media ? { target: mediaTarget(entry) } : {}),
    changes: [...projectChanges(entry.changes, isMedia), ...projectStructuredChanges(entry)],
    icon_path: isMedia ? mediaIcon(entry.operation) : isAgenda ? ICON.pencil : eventIcon(entry.action, entry.category),
    tone: isMedia ? mediaTone(entry.operation) : isAgenda ? 'info' : eventTone(entry.action, entry.category),
    ...(lifecycleBefore || lifecycleAfter ? { status_before: lifecycleBefore, status_after: lifecycleAfter } : {}),
  };
}

function registrationOverrideTitle(entry: EventActivity): string | null {
  const restriction = entry.overridden_restriction;
  if (!restriction) return null;
  return ({
    REGISTRATION_OPEN_AT: 'Registration opening date overridden', registration_open_at: 'Registration opening date overridden',
    REGISTRATION_CLOSE_AT: 'Registration closing date overridden', registration_close_at: 'Registration closing date overridden',
    IS_PAUSED: 'Registration pause overridden', is_paused: 'Registration pause overridden',
    CANCELLATION_DEADLINE: 'Cancellation deadline overridden', cancellation_deadline: 'Cancellation deadline overridden',
  } as Record<string, string>)[restriction] ?? null;
}

function structuredValue(values: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = values?.[key];
  return typeof value === 'string' && value ? value : null;
}

function projectStructuredChanges(entry: EventActivity): AuditTimelineChange[] {
  const changes: AuditTimelineChange[] = [];
  const previous = entry.previous_values ?? {};
  const resulting = entry.resulting_values ?? {};
  const labels: Record<string, string> = {
    registration_open_at: 'Registration opens', registration_close_at: 'Registration closes', cancellation_deadline: 'Cancellation deadline',
    capacity: 'Capacity', is_paused: 'Registration paused', eligibility_policy: 'Eligibility',
    ticket_public_id: 'Ticket reference', effective_cancellation_deadline: 'Effective cancellation deadline',
  };
  for (const key of Object.keys(labels)) {
    const from = previous[key]; const to = resulting[key];
    if (from !== undefined || to !== undefined) changes.push({ label: labels[key], ...(from !== undefined ? { from: formatStructuredValue(from) } : {}), ...(to !== undefined ? { to: formatStructuredValue(to) } : {}) });
  }
  const ticketPublicId = typeof entry.ticket_public_id === 'string' ? entry.ticket_public_id.trim() : '';
  if (ticketPublicId) {
    const formattedReference = formatStructuredValue(ticketPublicId);
    const alreadyProjected = changes.some(change => change.label === 'Ticket reference' && (change.from === formattedReference || change.to === formattedReference));
    if (!alreadyProjected) changes.push({ label: 'Ticket reference', to: formattedReference });
  }
  if (entry.overridden_restriction) changes.push({ label: 'Overridden restriction', to: humanize(entry.overridden_restriction) });
  if (entry.effective_cancellation_deadline) {
    changes.push({ label: 'Effective cancellation deadline', to: formatStructuredValue(entry.effective_cancellation_deadline) });
  }
  if (entry.capacity_reservations_released !== null && entry.capacity_reservations_released !== undefined) changes.push({ label: 'Capacity reservations released', to: String(entry.capacity_reservations_released) });
  return changes;
}

function formatStructuredValue(value: unknown): string {
  if (value === null) return 'Not set';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  }
  return humanize(String(value));
}
function humanize(value: string): string { return value.replace(/[_-]+/g, ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase()); }
function formatActivityReason(value: string | null | undefined): string | null {
  if (!value) return null;
  return ({ registration_cancelled: 'Registration cancellation', ticket_replaced: 'Ticket replacement', reconfirmation_expired: 'Reconfirmation expiry', administrative_override: 'Administrative override' } as Record<string, string>)[value] ?? humanize(value);
}

function agendaTitle(entry: EventActivity): string {
  switch (entry.operation) {
    case 'AGENDA_ITEM_CREATED': return 'Agenda item added';
    case 'AGENDA_ITEM_UPDATED': return 'Agenda item updated';
    case 'AGENDA_ITEM_DELETED': return 'Agenda item removed';
    case 'AGENDA_PUBLISHED': return 'Agenda published';
    case 'AGENDA_UNPUBLISHED': return 'Agenda unpublished';
    case 'AGENDA_RETURNED_TO_DRAFT': return 'Agenda returned to Draft';
    case 'AGENDA_RESCHEDULED': return 'Agenda rescheduled';
    default: return 'Agenda activity recorded';
  }
}

export function eventActivityActionLabel(action: string): string {
  return ({
    EVENT_CREATED: 'Event created', EVENT_UPDATED: 'Event updated', EVENT_PUBLISHED: 'Event published',
    EVENT_UNPUBLISHED: 'Event unpublished', EVENT_CANCELLED: 'Event cancelled', EVENT_POSTPONED: 'Event postponed',
    EVENT_ARCHIVED: 'Event archived', EVENT_RESTORED: 'Event restored', EVENT_DELETED: 'Event deleted',
    EVENT_PUBLICATION_SCHEDULED: 'Event publication scheduled', EVENT_PUBLICATION_CANCELLED: 'Event publication schedule cancelled',
  } as Record<string, string>)[action] ?? 'Event activity recorded';
}

function parentTitle(entry: EventActivity, parent: ParentKind): string {
  if (parent === 'series') {
    if (entry.operation === 'series_created') return 'Event Series created';
    if (entry.action === 'EVENT_UPDATED' || entry.operation === 'series_updated') return 'Event Series updated';
    return 'Event Series activity recorded';
  }
  return eventActivityActionLabel(entry.action);
}

function mediaTitle(entry: EventActivity): string {
  const purpose = entry.media?.purpose;
  switch (entry.operation) {
    case 'added': return purpose === 'COVER' ? 'Cover image added' : purpose === 'RESOURCE' ? 'Resource added' : purpose === 'GALLERY' ? 'Gallery media added' : 'Media added';
    case 'cover_replaced': return 'Cover image replaced';
    case 'access_level_changed': return purpose === 'RESOURCE' ? 'Resource access level changed' : 'Media access level changed';
    case 'reordered': return 'Gallery order updated';
    case 'removed': return purpose === 'COVER' ? 'Cover image removed' : purpose === 'RESOURCE' ? 'Resource removed' : purpose === 'GALLERY' ? 'Gallery media removed' : 'Media removed';
    case 'details_updated': return purpose === 'RESOURCE' ? 'Resource details updated' : 'Media details updated';
    default: return 'Media activity recorded';
  }
}

function mediaTarget(entry: EventActivity): string {
  const media = entry.media;
  if (!media) return '';
  const name = media.title.trim() || media.filename.trim() || (media.external_provider ? `${media.external_provider} video` : media.media_kind === 'DOCUMENT' ? 'Document' : 'Media item');
  const kind = media.media_kind === 'IMAGE' ? 'Image' : media.media_kind === 'VIDEO' ? 'Video' : media.media_kind === 'DOCUMENT' ? 'Document' : '';
  return kind ? `${name} · ${kind}` : name;
}

function projectChanges(value: Record<string, unknown>, isMedia: boolean): AuditTimelineChange[] {
  const allowed = isMedia ? MEDIA_FIELDS : PARENT_FIELDS;
  return Object.entries(value ?? {}).flatMap(([field, raw]) => {
    const label = allowed[field];
    if (!label || !raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    const change = raw as Record<string, unknown>;
    if (change['updated'] === true) return [{ label, to: 'Updated' }];
    const from = safeValue(change['from'], field);
    const to = safeValue(change['to'], field);
    return from === undefined && to === undefined ? [] : [{ label, ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) }];
  });
}

function safeValue(value: unknown, field: string): string | undefined {
  if (!(typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null)) return undefined;
  if (field === 'display_order' && typeof value === 'number') return String(value + 1);
  if (field === 'visibility') return ({ PUBLIC: 'Public', MEMBERS_ONLY: 'Members only', INVITATION_ONLY: 'Invitation only' } as Record<string, string>)[String(value)] ?? formatAuditValue(value);
  if (field === 'access_mode') return ({ STAFF_ONLY: 'Staff only', MEMBERS_ONLY: 'Members only', REGISTERED_ATTENDEES: 'Registered attendees', INVITATION_ONLY: 'Invitation only', PUBLIC: 'Public' } as Record<string, string>)[String(value)] ?? formatAuditValue(value);
  return formatAuditValue(value);
}

function mediaIcon(operation?: string | null): string {
  if (operation === 'added') return ICON.plus;
  if (operation === 'cover_replaced') return ICON.replace;
  if (operation === 'access_level_changed') return ICON.access;
  if (operation === 'reordered') return ICON.reorder;
  if (operation === 'removed') return ICON.trash;
  if (operation === 'details_updated') return ICON.pencil;
  return ICON.clock;
}

function mediaTone(operation?: string | null): AuditTimelineEvent['tone'] {
  if (operation === 'added') return 'success';
  if (operation === 'removed') return 'danger';
  if (operation === 'cover_replaced') return 'warning';
  return 'info';
}

function eventIcon(action: string, category?: EventActivity['category']): string {
  if (category === 'TICKET_OPERATIONS') return action === 'EVENT_TICKET_INVALIDATED' ? ICON.cancel : action === 'EVENT_TICKET_REPLACED' ? ICON.replace : ICON.access;
  if (category === 'PARTICIPATION') return action.includes('CANCELLED') || action.includes('EXPIRED') ? ICON.cancel : action.includes('RECONFIRM') ? ICON.check : ICON.plus;
  if (category === 'ADMINISTRATIVE_OVERRIDES') return ICON.access;
  if (category === 'REGISTRATION_SETTINGS') return ICON.pencil;
  if (action === 'EVENT_CREATED') return ICON.plus;
  if (action === 'EVENT_UPDATED') return ICON.pencil;
  if (action === 'EVENT_PUBLISHED') return ICON.check;
  if (action.includes('CANCELLED') || action.includes('DELETED')) return ICON.cancel;
  if (action.includes('ARCHIVED')) return ICON.archive;
  if (action.includes('RESTORED')) return ICON.restore;
  return ICON.clock;
}

function eventTone(action: string, category?: EventActivity['category']): AuditTimelineEvent['tone'] {
  if (category === 'TICKET_OPERATIONS' && action === 'EVENT_TICKET_INVALIDATED') return 'danger';
  if (category === 'ADMINISTRATIVE_OVERRIDES') return 'warning';
  if (category === 'PARTICIPATION' && action.includes('CANCELLED')) return 'danger';
  if (category === 'PARTICIPATION' && (action.includes('CONFIRMED') || action.includes('REJOINED'))) return 'success';
  if (action === 'EVENT_PUBLISHED' || action.includes('CREATED') || action.includes('RESTORED')) return 'success';
  if (action.includes('CANCELLED') || action.includes('DELETED')) return 'danger';
  if (action.includes('SCHEDULED') || action.includes('POSTPONED') || action.includes('ARCHIVED') || action === 'EVENT_UNPUBLISHED') return 'warning';
  return 'info';
}
