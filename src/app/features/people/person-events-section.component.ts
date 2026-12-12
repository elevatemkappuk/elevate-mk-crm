import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventsService } from '../../core/events/events.service';
import { EventParticipationRecord } from '../../core/events/events.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { TicketHistoryComponent } from '../../shared/ui/ticket-history.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ConfirmationContextItem, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';

type PersonParticipationAction = 'cancel' | 'override-cancel' | 'reconfirm' | 'replace-ticket' | 'rejoin';

@Component({ selector: 'app-person-events-section', imports: [CommonModule, RouterLink, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent, TicketHistoryComponent, CrmDrawerComponent, ConfirmationDialogComponent], templateUrl: './person-events-section.component.html', styleUrl: './person-events-section.component.css' })
export class PersonEventsSectionComponent {
  readonly personId = input.required<number>();
  readonly personName = input<string | null>(null);
  readonly refreshToken = input(0);
  private readonly events = inject(EventsService); private readonly destroyRef = inject(DestroyRef); private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly rows = signal<EventParticipationRecord[]>([]); readonly busyId = signal<number | null>(null); readonly ticketHistoryRow = signal<EventParticipationRecord | null>(null); readonly operationDialog = signal<{ row: EventParticipationRecord; action: PersonParticipationAction } | null>(null); readonly dialogReason = signal(''); readonly dialogError = signal<string | null>(null); readonly dialogBusy = signal(false);
  constructor() {
    effect(() => {
      const personId = this.personId();
      this.refreshToken();
      this.load(personId);
    });
  }
  load(personId = this.personId()): void { this.loading.set(true); this.error.set(null); this.events.personParticipations(personId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.rows.set(value.results); this.loading.set(false); }, error: () => { this.error.set('Event participation history could not be loaded.'); this.loading.set(false); } }); }
  canOverride(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_OVERRIDE'); }
  canResend(): boolean { return this.access.hasCapability('EVENTS_TICKET_RESEND'); }
  canReplace(): boolean { return this.access.hasCapability('EVENTS_TICKET_REPLACE'); }
  action(row: EventParticipationRecord, action: string, justification = '', targetLifecycle?: string): void { if (this.busyId() !== null) return; const inDialog = this.operationDialog()?.row.id === row.id; this.busyId.set(row.id); const body = justification || targetLifecycle ? { ...(justification ? { justification } : {}), ...(targetLifecycle ? { target_lifecycle: targetLifecycle } : {}) } : {}; this.events.participationAction(row.id, action, body).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.toast.success('Participation updated'); this.busyId.set(null); this.dialogBusy.set(false); if (inDialog) this.cancelOperation(); this.load(); }, error: error => { this.busyId.set(null); this.dialogBusy.set(false); if (inDialog) { const detail = error?.error?.detail || 'The participation action could not be completed.'; this.dialogError.set(action === 'reconfirm' ? `Reconfirmation unsuccessful\n${detail}` : detail); } else this.toast.error('The participation action could not be completed.'); } }); }
  justifiedAction(row: EventParticipationRecord, action: string): void { if (['cancel', 'reconfirm', 'replace-ticket', 'rejoin'].includes(action)) this.beginAction(row, action as PersonParticipationAction); }
  beginAction(row: EventParticipationRecord, action: PersonParticipationAction): void { if (this.dialogBusy() || this.eventCancelled(row) || (action === 'cancel' && !this.canCancel(row)) || (action === 'override-cancel' && !this.canCancelOverride(row)) || (action === 'rejoin' && !this.canRejoin(row)) || (action === 'replace-ticket' && (!this.canReplace() || !row.ticket?.effective_valid)) || (action === 'reconfirm' && !this.canReconfirm(row))) return; this.operationDialog.set({ row, action }); this.dialogReason.set(''); this.dialogError.set(null); }
  operationContext(): readonly ConfirmationContextItem[] { const operation = this.operationDialog(); if (!operation) return []; return [{ label: 'Participant', value: this.personName() || `Person ${this.personId()}` }, { label: 'Event', value: operation.row.event?.name || `Event ${operation.row.event_id}` }, { label: 'Current status', value: this.label(operation.row.registration_lifecycle) }]; }
  operationTitle(): string { const action = this.operationDialog()?.action; return action === 'cancel' ? 'Cancel registration?' : action === 'override-cancel' ? 'Override cancellation deadline?' : action === 'replace-ticket' ? 'Replace ticket?' : action === 'reconfirm' ? 'Reconfirm participation?' : 'Rejoin Event?'; }
  operationMessage(): string { const action = this.operationDialog()?.action; return action === 'cancel' ? "The participant's ticket will no longer be valid, and their reserved place will be released. Their registration history will be retained." : action === 'override-cancel' ? "The cancellation deadline has passed. This explicit administrative override will invalidate the participant's ticket, release their reserved place and be recorded in audit history." : action === 'replace-ticket' ? "The current ticket will no longer be valid, and a new ticket will be issued. The participant's registration and reserved place will remain unchanged." : action === 'reconfirm' ? 'Confirm the participant’s registration for the current Event schedule. Their existing ticket, registration timestamp and reserved place will remain unchanged.' : 'This creates a new native registration and secure ticket for the cancelled participation.'; }
  operationReasonLabel(): string { const action = this.operationDialog()?.action; return action === 'cancel' ? 'Reason for cancellation' : action === 'override-cancel' ? 'Reason for cancellation override' : action === 'replace-ticket' ? 'Reason for replacement' : action === 'reconfirm' ? 'Reason for reconfirmation' : 'Justification'; }
  operationReasonPlaceholder(): string { const action = this.operationDialog()?.action; return action === 'cancel' ? 'Enter the reason for cancelling this registration.' : action === 'override-cancel' ? 'Explain the approved reason for overriding the cancellation deadline.' : action === 'replace-ticket' ? 'Enter the reason for replacing this ticket.' : action === 'reconfirm' ? 'Enter the reason for reconfirming this participation.' : 'Explain why this participation action is required.'; }
  operationCancelLabel(): string { const action = this.operationDialog()?.action; return action === 'cancel' || action === 'override-cancel' ? 'Keep registration' : 'Cancel'; }
  operationConfirmLabel(): string { const action = this.operationDialog()?.action; return action === 'override-cancel' ? 'Override and cancel registration' : action === 'cancel' ? 'Cancel registration' : action === 'replace-ticket' ? 'Replace ticket' : action === 'reconfirm' ? 'Reconfirm participation' : 'Rejoin Event'; }
  operationVariant(): 'primary' | 'destructive-outline' { return ['cancel', 'override-cancel'].includes(this.operationDialog()?.action || '') ? 'destructive-outline' : 'primary'; }
  confirmOperation(): void { const operation = this.operationDialog(); const reason = this.dialogReason().trim(); if (!operation || this.dialogBusy() || !reason) return; if (reason.length > 4000) { this.dialogError.set('Keep the justification to 4,000 characters or fewer.'); return; } this.dialogBusy.set(true); this.dialogError.set(null); if (operation.action === 'rejoin') { this.events.addStaffParticipant(operation.row.event_id, { person_id: this.personId(), justification: reason }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.toast.success('Participant rejoined'); this.dialogBusy.set(false); this.cancelOperation(); this.load(); }, error: error => { this.dialogBusy.set(false); this.dialogError.set(error?.error?.detail || 'The participation action could not be completed.'); } }); return; } if (operation.action === 'override-cancel') { this.action(operation.row, 'override', reason, 'CANCELLED'); return; } this.action(operation.row, operation.action, reason); }
  cancelOperation(): void { if (!this.dialogBusy()) { this.operationDialog.set(null); this.dialogReason.set(''); this.dialogError.set(null); } }
  label(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Historical'; }
  registrationSourceLabel(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Historical'; }
  canViewEventDetails(): boolean { return this.access.hasCapability('EVENTS_READ'); }
  registrationStatusTone(row: EventParticipationRecord): StatusBadgeTone { return row.registration_lifecycle === 'CONFIRMED' ? 'success' : row.registration_lifecycle === 'PENDING_RECONFIRMATION' ? 'warning' : this.isNativeParticipation(row) ? 'default' : 'muted'; }
  isNativeParticipation(row: EventParticipationRecord): boolean { return row.registration_lifecycle !== null && row.registration_method !== null; }
  eventCancelled(row: EventParticipationRecord): boolean { return row.event?.status === 'CANCELLED'; }
  canCancel(row: EventParticipationRecord): boolean { return !this.eventCancelled(row) && this.isNativeParticipation(row) && this.access.hasCapability('EVENTS_PARTICIPATION_MANAGE') && row.action_eligibility?.cancellation?.ordinary_allowed === true; }
  canCancelOverride(row: EventParticipationRecord): boolean { return !this.eventCancelled(row) && this.canOverride() && this.isNativeParticipation(row) && row.action_eligibility?.cancellation?.override_available === true; }
  canReconfirm(row: EventParticipationRecord): boolean { return !this.eventCancelled(row) && this.canOverride() && this.isNativeParticipation(row) && row.registration_lifecycle === 'PENDING_RECONFIRMATION' && row.action_eligibility?.staff_reconfirmation?.allowed === true; }
  participationAvailabilityMessages(row: EventParticipationRecord): string[] { const messages: string[] = []; if (row.registration_lifecycle === 'PENDING_RECONFIRMATION' && !this.canReconfirm(row)) { const message = row.action_eligibility?.staff_reconfirmation?.message; if (message) messages.push(message); } if (row.action_eligibility?.cancellation?.ordinary_allowed === false) { const message = row.action_eligibility.cancellation.message; if (message && !messages.includes(message)) messages.push(message); } return messages; }
  reconfirmationAvailabilityMessage(row: EventParticipationRecord): string | null { const messages = this.participationAvailabilityMessages(row); return messages.length ? messages.join(' ') : null; }
  canRejoin(row: EventParticipationRecord): boolean { return !this.eventCancelled(row) && this.canOverride() && this.isNativeParticipation(row) && row.registration_lifecycle === 'CANCELLED'; }
  canViewTicketHistory(row: EventParticipationRecord): boolean { return !!row.ticket || !!row.ticket_history?.length; }
  ticketLabel(row: EventParticipationRecord): string { return row.ticket?.effective_valid ? 'Valid' : row.ticket?.effective_status === 'REVOKED' || row.ticket?.status === 'REVOKED' || row.ticket?.revoked_at || row.ticket?.invalidity_reasons?.includes('RECONFIRMATION_EXPIRED') ? 'Invalidated' : row.ticket ? 'Suspended' : row.ticket_history?.length ? 'Invalidated' : 'No ticket'; }
  ticketTone(row: EventParticipationRecord): StatusBadgeTone { return row.ticket?.effective_valid ? 'success' : row.ticket?.effective_status === 'REVOKED' || row.ticket?.status === 'REVOKED' || row.ticket?.revoked_at || row.ticket?.invalidity_reasons?.includes('RECONFIRMATION_EXPIRED') || (!row.ticket && !!row.ticket_history?.length) ? 'error' : row.ticket ? 'warning' : 'muted'; }
}
