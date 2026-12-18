import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { formatForbiddenError } from '../../core/http/forbidden-error';
import { PeopleService } from '../../core/people/people.service';
import { PaginatedPersonAuditHistoryResponse, PersonAuditFieldChange, PersonAuditHistoryEvent } from '../../core/people/people.types';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditEventLabel, formatAuditValue as formatSharedAuditValue } from '../../shared/ui/audit-presentation';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { formatAuditActor } from '../../shared/ui/audit-actor-presentation';

interface RenderedAuditChange { label: string; from?: string; to?: string; }

@Component({
  selector: 'app-person-audit-history-section',
  imports: [CommonModule, CrmSectionCardComponent, AuditTimelineComponent],
  templateUrl: './person-audit-history-section.component.html',
  styleUrl: './person-audit-history-section.component.css',
})
export class PersonAuditHistorySectionComponent {
  readonly personId = input.required<number>();
  readonly refreshToken = input(0);
  private readonly peopleService = inject(PeopleService);
  private readonly destroyRef = inject(DestroyRef);
  readonly events = signal<PersonAuditHistoryEvent[]>([]);
  readonly count = signal(0);
  readonly currentPage = signal(1);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly hasNextPage = signal(false);
  readonly hasPreviousPage = signal(false);
  readonly hasPagination = computed(() => this.hasNextPage() || this.hasPreviousPage());
  readonly countLabel = computed(() => this.count() === 1 ? '1 recorded visible event.' : `${this.count()} recorded visible events.`);

  constructor() {
    effect(() => {
      const personId = this.personId();
      this.refreshToken();
      untracked(() => { this.resetState(); this.loadPage(personId, 1); });
    }, { allowSignalWrites: true });
  }

  retry(): void { this.loadPage(this.personId(), this.currentPage()); }
  goToNextPage(): void { if (this.hasNextPage() && !this.loading()) this.loadPage(this.personId(), this.currentPage() + 1); }
  goToPreviousPage(): void { if (this.hasPreviousPage() && !this.loading()) this.loadPage(this.personId(), this.currentPage() - 1); }

  timelineEvents(): AuditTimelineEvent[] {
    return this.events().map((event) => ({
      id: event.id, event_type: event.action, title: this.auditTitle(event), occurred_at: event.occurred_at,
      actor: this.actorLabel(event), changes: this.getRenderedChanges(event),
      icon_path: this.auditIconPath(event.action), tone: this.auditTone(event.action),
    }));
  }

  actorLabel(event: PersonAuditHistoryEvent): string { return formatAuditActor(event.actor); }

  getRenderedChanges(event: PersonAuditHistoryEvent): RenderedAuditChange[] {
    if (event.entity_type === 'CommunityAttendanceVisibilityRestriction') {
      return this.getRestrictionChanges(event);
    }

    const rows: RenderedAuditChange[] = [];
    for (const [fieldName, rawValue] of Object.entries(event.changes ?? {})) {
      const change = coerceAuditFieldChange(rawValue);
      if (!change || (change.changed === true && change.from === undefined && change.to === undefined)) continue;
      rows.push({ label: formatAuditFieldLabel(fieldName), from: formatAuditValue(change.from), to: formatAuditValue(change.to) });
    }
    return rows;
  }

  private getRestrictionChanges(event: PersonAuditHistoryEvent): RenderedAuditChange[] {
    const rows: RenderedAuditChange[] = [];
    const scope = coerceAuditFieldChange(event.changes?.['scope']);
    const reason = coerceAuditFieldChange(event.changes?.['reason']);
    const scopeValue = scope?.to ?? scope?.from;
    const reasonValue = reason?.to ?? reason?.from;

    if (scopeValue !== undefined) rows.push({ label: 'Scope', to: formatAuditValue(scopeValue) });
    if (reasonValue !== undefined) {
      rows.push({
        label: event.action === 'ATTENDANCE_RESTRICTION_REMOVED' || event.description.includes('removed')
          ? 'Removal reason'
          : 'Reason',
        to: formatAuditValue(reasonValue),
      });
    }
    return rows;
  }

  private auditTitle(event: PersonAuditHistoryEvent): string {
    const titles: Record<string, string> = {
      PERSON_CREATED: 'Person created', PERSON_UPDATED: 'Person updated', PERSON_ARCHIVED: 'Person archived',
      PERSON_RESTORED: 'Person restored', PROFESSIONAL_PROFILE_CREATED: 'Professional profile created',
      PROFESSIONAL_PROFILE_UPDATED: 'Professional profile updated', MEMBERSHIP_CREATED: 'Membership created',
      MEMBERSHIP_ENDED: 'Membership ended', COMMUNITY_ACCOUNT_ACTIVATED: 'Community account activated',
      ATTENDANCE_RESTRICTION_IMPOSED: 'Attendance visibility restriction imposed',
      ATTENDANCE_RESTRICTION_REMOVED: 'Attendance visibility restriction removed',
      MARKETING_PREFERENCE_OPTED_IN: 'Marketing preference opted in', MARKETING_PREFERENCE_OPTED_OUT: 'Marketing preference opted out',
      LEGAL_HOLD_PLACED: 'Legal hold placed', LEGAL_HOLD_RELEASED: 'Legal hold released',
    };
    if (event.entity_type === 'CommunityAttendanceVisibilityRestriction' && event.description !== 'Person updated') {
      return event.description;
    }
    return titles[event.action] ?? formatAuditEventLabel(event.action, event.description);
  }

  private auditIconPath(action: string): string {
    if (action.includes('CREATED') || action.includes('ACTIVATED') || action.includes('RESTORED')) return 'M12 5v14M5 12h14';
    if (action.includes('ARCHIVED') || action.includes('ENDED') || action.includes('OPTED_OUT') || action.includes('RELEASED')) return 'M5 12h14';
    if (action.includes('LEGAL_HOLD')) return 'M12 3l8 4v5c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V7l8-4z';
    return 'M12 3v18M3 12h18';
  }

  private auditTone(action: string): 'success' | 'warning' | 'danger' | 'info' {
    if (action.includes('CREATED') || action.includes('ACTIVATED') || action.includes('RESTORED') || action.includes('OPTED_IN')) return 'success';
    if (action.includes('ARCHIVED') || action.includes('ENDED') || action.includes('OPTED_OUT') || action.includes('LEGAL_HOLD')) return 'warning';
    return 'info';
  }

  private loadPage(personId: number, page: number): void {
    if (this.loading()) return;
    this.currentPage.set(page); this.loading.set(true); this.errorMessage.set(null);
    this.peopleService.getPersonAuditHistory(personId, page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => this.applyResponse(response, page),
      error: (error: HttpErrorResponse) => { this.loading.set(false); this.loaded.set(true); this.errorMessage.set(formatAuditHistoryError(error)); },
      complete: () => this.loading.set(false),
    });
  }

  private applyResponse(response: PaginatedPersonAuditHistoryResponse, page: number): void {
    this.events.set(response.results); this.count.set(response.count); this.currentPage.set(page);
    this.hasNextPage.set(Boolean(response.next)); this.hasPreviousPage.set(Boolean(response.previous));
    this.loaded.set(true); this.errorMessage.set(null);
  }

  private resetState(): void {
    this.events.set([]); this.count.set(0); this.currentPage.set(1); this.loading.set(false);
    this.loaded.set(false); this.errorMessage.set(null); this.hasNextPage.set(false); this.hasPreviousPage.set(false);
  }
}

function coerceAuditFieldChange(value: unknown): PersonAuditFieldChange | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (!Object.keys(candidate).every((key) => ['from', 'to', 'changed'].includes(key))) return null;
  const result: PersonAuditFieldChange = {};
  if ('from' in candidate && isSafeAuditPrimitive(candidate['from'])) result.from = candidate['from'];
  if ('to' in candidate && isSafeAuditPrimitive(candidate['to'])) result.to = candidate['to'];
  if ('changed' in candidate && typeof candidate['changed'] === 'boolean') result.changed = candidate['changed'];
  return Object.keys(result).length ? result : null;
}
function isSafeAuditPrimitive(value: unknown): value is string | number | boolean | null {
  return value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}
function formatAuditFieldLabel(fieldName: string): string {
  const normalized = fieldName.trim().replace(/_/g, ' ');
  return normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : 'Change';
}
function formatAuditValue(value: string | number | boolean | null | undefined): string | undefined {
  return formatSharedAuditValue(value);
}
function formatAuditHistoryError(error: HttpErrorResponse): string {
  if (error.status === 403) return formatForbiddenError(error, "We couldn't load audit history for this account.");
  if (error.status === 404) return "We couldn't load audit history for this person.";
  return "We couldn't load audit history.";
}
