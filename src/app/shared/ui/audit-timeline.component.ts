import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StateMessageComponent } from './state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from './status-badge.component';

export interface AuditTimelineChange {
  label: string;
  from?: string;
  to?: string;
  status?: boolean;
}

export interface AuditTimelineEvent {
  id: number | string;
  event_type: string;
  title: string;
  occurred_at: string;
  actor: string;
  target?: string | null;
  target_label?: string;
  target_url?: string | null;
  reason?: string | null;
  outcome?: string | null;
  changes?: readonly AuditTimelineChange[];
  icon_path?: string;
  tone?: 'success' | 'warning' | 'danger' | 'info';
  status_before?: string | null;
  status_after?: string | null;
}

@Component({
  selector: 'app-audit-timeline',
  imports: [CommonModule, RouterLink, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './audit-timeline.component.html',
  styleUrl: './audit-timeline.component.css',
})
export class AuditTimelineComponent {
  readonly events = input<readonly AuditTimelineEvent[]>([]);
  readonly loading = input(false);
  readonly loaded = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly emptyMessage = input('No audit history recorded.');
  readonly loadingTitle = input('Loading audit history');
  readonly loadingMessage = input('Retrieving recorded audit history.');
  readonly refreshingMessage = input('Refreshing audit history.');
  readonly hasNextPage = input(false);
  readonly hasPreviousPage = input(false);
  readonly retryRequested = output<void>();
  readonly nextPageRequested = output<void>();
  readonly previousPageRequested = output<void>();
  readonly eventSelected = output<AuditTimelineEvent>();
  readonly selectable = input(false);

  groups(): Array<{ date: string; label: string; events: readonly AuditTimelineEvent[] }> {
    const groups = new Map<string, AuditTimelineEvent[]>();
    const events = [...this.events()].sort((left, right) => {
      const timeDifference = new Date(right.occurred_at).getTime() - new Date(left.occurred_at).getTime();
      return timeDifference || String(right.id).localeCompare(String(left.id));
    });
    for (const event of events) {
      const date = new Date(event.occurred_at);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const entries = groups.get(key) ?? [];
      entries.push(event);
      groups.set(key, entries);
    }
    return Array.from(groups, ([date, events]) => ({ date, label: this.dateLabel(events[0].occurred_at), events }));
  }

  dateTime(value: string): string { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value)); }
  dateLabel(value: string): string { return new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(value)); }
  statusLabel(value: string): string {
    if (value === 'AUTHORIZED' || value === 'AUTHORISED') return 'Authorised';
    return value.replace(/[_-]+/g, ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
  }
  statusTone(value: string): StatusBadgeTone {
    if (['AUTHORISED', 'VISIBLE', 'INCLUDED', 'ACTIVE', 'CONFIRMED'].includes(value)) return 'success';
    if (['DRAFT', 'SCHEDULED'].includes(value)) return 'info';
    if (['WITHDRAWN', 'HIDDEN', 'EXCLUDED'].includes(value)) return 'warning';
    if (['TERMINATED', 'CANCELLED', 'ARCHIVED'].includes(value)) return 'archived';
    return 'neutral';
  }
}
