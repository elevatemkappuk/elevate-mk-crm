import { StatusBadgeTone } from '../../shared/ui/status-badge.component';

export type EventTemporalStatus = 'UPCOMING' | 'IN_PROGRESS' | 'PAST' | 'SCHEDULED' | 'POSTPONED' | 'COMPLETED' | 'CANCELLED' | 'DRAFT';

export interface EventTemporalStatusInput {
  status: string | null;
  publication_status?: string | null;
  start_at: string | null;
  end_at?: string | null;
}

export interface EventTemporalPresentation {
  status: EventTemporalStatus;
  label: string;
  tone: StatusBadgeTone;
}

const explicit: Record<string, EventTemporalPresentation> = {
  POSTPONED: { status: 'POSTPONED', label: 'Postponed', tone: 'warning' },
  COMPLETED: { status: 'COMPLETED', label: 'Completed', tone: 'success' },
  CANCELLED: { status: 'CANCELLED', label: 'Cancelled', tone: 'error' },
};

export function eventTemporalPresentation(event: EventTemporalStatusInput, now = new Date()): EventTemporalPresentation {
  const lifecycle = event.status ?? '';
  if (explicit[lifecycle]) return explicit[lifecycle];
  if (lifecycle !== 'SCHEDULED') return { status: 'SCHEDULED', label: 'Scheduled', tone: 'info' };
  if (event.publication_status === 'UNPUBLISHED') return { status: 'DRAFT', label: 'Draft', tone: 'muted' };

  const start = parseTimestamp(event.start_at);
  const end = parseTimestamp(event.end_at);
  if (start === null || (end !== null && end <= start)) return { status: 'SCHEDULED', label: 'Scheduled', tone: 'info' };
  const nowMs = now.getTime();
  if (nowMs < start) return { status: 'UPCOMING', label: 'Upcoming', tone: 'info' };
  if (end !== null && nowMs < end) return { status: 'IN_PROGRESS', label: 'In progress', tone: 'warning' };
  if (end !== null) return { status: 'PAST', label: 'Past', tone: 'neutral' };
  return { status: 'SCHEDULED', label: 'Scheduled', tone: 'info' };
}

function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/.test(value)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}
