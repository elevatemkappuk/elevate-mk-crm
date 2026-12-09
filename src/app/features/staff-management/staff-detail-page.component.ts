import { CommonModule, DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { StaffActivityEvent, StaffDetail, StaffPrivacyCapability, StaffPrivacySummary, StaffReactivationResponse, StaffRolePrivacyPreview } from '../../core/staff-management/staff-management.types';
import { staffRoleLabel } from '../../core/staff-management/staff-management.labels';
import { AuthService } from '../../core/auth/auth.service';
import { DetailListComponent } from '../../shared/ui/detail-list.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ToastService } from '../../shared/ui/toast.service';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { formatAuditEventLabel, formatAuditOutcome, formatAuditReason } from '../../shared/ui/audit-presentation';
import { orderPrivacyPermissions, privacyPermissionLabel } from '../../shared/ui/privacy-presentation';
import { CrmActionMenuDirective } from '../../shared/ui/crm-action-menu.directive';

@Component({
  selector: 'app-staff-detail-page',
  imports: [CommonModule, RouterLink, DetailListComponent, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent, ConfirmationDialogComponent, CrmDrawerComponent, AuditTimelineComponent, CrmActionMenuDirective],
  templateUrl: './staff-detail-page.component.html',
  styleUrl: './staff-detail-page.component.css',
})
export class StaffDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(StaffManagementService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  readonly detail = signal<StaffDetail | null>(null);
  readonly activity = signal<StaffActivityEvent[]>([]);
  readonly activityLoading = signal(true);
  readonly activityError = signal<string | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly action = signal<{ kind: 'resend' | 'cancel'; id: string } | { kind: 'cancel-email-change'; id: number } | { kind: 'promote' | 'role' | 'deactivate' | 'reactivate' | 'disable-account' | 'enable-account' | 'password-reset'; id: number } | null>(null);
  readonly reason = signal('');
  readonly selectedRole = signal<'CRM_ADMIN' | 'CRM_MANAGER' | 'CRM_VIEWER'>('CRM_VIEWER');
  readonly actionBusy = signal(false);
  readonly emailChangeOpen = signal(false);
  readonly requestedEmail = signal('');
  readonly rolePreview = signal<StaffRolePrivacyPreview | null>(null);
  readonly rolePreviewState = signal<'idle' | 'loading' | 'ready' | 'error' | 'unauthorized'>('idle');
  readonly selectedTab = signal<'overview' | 'privacy' | 'history' | 'activity'>('overview');
  private rolePreviewEpoch = 0;

  constructor() {
    this.route.paramMap.pipe(
      switchMap(params => {
        const id = Number(params.get('id'));
        return this.service.get(id).pipe(
          tap(detail => {
            this.closeActionsMenu();
            this.detail.set(detail);
            this.loading.set(false);
            this.loadActivity(id);
          }),
          catchError(() => { this.error.set('Staff details could not be loaded.'); this.loading.set(false); return of(null); }),
        );
      }), takeUntilDestroyed(this.destroyRef),
    ).subscribe();
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(fragment => {
      this.selectedTab.set(fragment === 'privacy' || fragment === 'history' || fragment === 'activity' ? fragment : 'overview');
    });
  }

  openInvitationAction(kind: 'resend' | 'cancel', id: string): void { this.closeActionsMenu(); this.reason.set(''); this.actionError.set(null); this.action.set({ kind, id }); }
  openPromotionAction(userId: number | null): void {
    if (userId === null) return;
    this.closeActionsMenu(); this.reason.set(''); this.actionError.set(null); this.action.set({ kind: 'promote', id: userId });
  }
  openRoleAction(userId: number | null, currentRole: StaffDetail['crm_role']): void {
    if (userId === null || currentRole === null) return;
    const replacement = currentRole === 'CRM_MANAGER' ? 'CRM_VIEWER' : 'CRM_MANAGER';
    this.closeActionsMenu(); this.reason.set(''); this.actionError.set(null); this.selectedRole.set(replacement); this.action.set({ kind: 'role', id: userId }); this.loadRolePreview(userId, replacement);
  }
  openLifecycleAction(kind: 'deactivate' | 'reactivate', userId: number | null): void {
    if (userId === null) return;
    this.closeActionsMenu(); this.reason.set(''); this.actionError.set(null); this.selectedRole.set(kind === 'reactivate' ? 'CRM_VIEWER' : 'CRM_MANAGER'); this.action.set({ kind, id: userId });
  }
  openAccountAction(kind: 'disable-account' | 'enable-account' | 'password-reset', userId: number | null): void {
    if (userId === null) return;
    this.closeActionsMenu(); this.reason.set(''); this.actionError.set(null); this.action.set({ kind, id: userId });
  }
  openEmailChange(): void { this.closeActionsMenu(); this.requestedEmail.set(''); this.reason.set(''); this.actionError.set(null); this.emailChangeOpen.set(true); }
  closeEmailChange(): void { if (!this.actionBusy()) this.emailChangeOpen.set(false); }
  confirmEmailChange(): void {
    const staff = this.detail();
    if (!staff || !staff.user_id || !this.requestedEmail().trim() || !this.reason().trim() || this.actionBusy()) return;
    this.actionBusy.set(true); this.actionError.set(null);
    this.service.requestLoginEmailChange(staff.user_id, this.requestedEmail().trim(), this.reason().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.actionBusy.set(false); this.emailChangeOpen.set(false); this.reason.set(''); this.requestedEmail.set(''); this.reload(); this.toast.success('Verification email queued', 'The login-email change is pending verification.'); },
      error: () => { this.actionBusy.set(false); this.actionError.set('The login-email change could not be queued.'); },
    });
  }
  openEmailChangeCancellation(requestId: number): void { this.reason.set(''); this.actionError.set(null); this.action.set({ kind: 'cancel-email-change', id: requestId }); }
  invitationStatus(invitation: StaffDetail['invitations'][number]): string {
    if (invitation.accepted_at) return 'Accepted';
    if (invitation.revoked_at) return 'Cancelled';
    if (invitation.superseded_at) return 'Superseded';
    return new Date(invitation.expires_at).getTime() <= Date.now() ? 'Expired' : 'Pending';
  }
  closeInvitationAction(): void { if (!this.actionBusy()) this.action.set(null); }
  closeRoleAction(): void { if (!this.actionBusy()) { this.rolePreviewEpoch += 1; this.rolePreview.set(null); this.rolePreviewState.set('idle'); this.action.set(null); } }
  selectRole(value: string): void {
    if (value !== 'CRM_ADMIN' && value !== 'CRM_MANAGER' && value !== 'CRM_VIEWER') return;
    if (value === this.detail()?.crm_role || value === 'CRM_ADMIN') return;
    this.selectedRole.set(value);
    const pending = this.action();
    if (pending?.kind === 'role') this.loadRolePreview(pending.id, value);
  }
  loadRolePreview(userId: number, roleCode: string): void {
    const requestEpoch = ++this.rolePreviewEpoch;
    this.rolePreview.set(null);
    if (roleCode === this.detail()?.crm_role) { this.rolePreviewState.set('idle'); return; }
    if (!this.auth.hasPrivacyAdministration()) { this.rolePreviewState.set('unauthorized'); return; }
    this.rolePreviewState.set('loading');
    this.service.previewStaffRole(userId, roleCode, 'Role-change privacy preview').pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (requestEpoch === this.rolePreviewEpoch && this.rolePreviewState() === 'loading') this.rolePreviewState.set('idle'); }),
    ).subscribe({
      next: value => { if (requestEpoch !== this.rolePreviewEpoch || this.action()?.id !== userId || this.selectedRole() !== roleCode || !this.auth.hasPrivacyAdministration()) return; this.rolePreview.set(value); this.rolePreviewState.set('ready'); },
      error: error => { if (requestEpoch !== this.rolePreviewEpoch) return; this.rolePreviewState.set(error.status === 403 ? 'unauthorized' : 'error'); },
    });
  }
  privacySourceLabel(source: string): string {
    return ({ ROLE_DEFAULT: 'Role default', INDIVIDUAL_GRANT: 'Direct grant', INDIVIDUAL_RESTRICTION: 'Direct restriction', SUPERUSER_BYPASS: 'Administrator authority', ACCOUNT_INELIGIBLE: 'Account ineligible', STAFF_ROLE_INELIGIBLE: 'Staff or role ineligible', SUSPENDED: 'Suspended grant', REVOKED: 'Revoked grant' } as Record<string, string>)[source] ?? this.humanizePrivacyState(source);
  }
  capabilityStateLabel(capability: StaffPrivacyCapability): string { return capability.individual_restriction_active ? 'Restricted' : capability.effective ? 'Allowed' : 'No access'; }
  capabilityStateTone(capability: StaffPrivacyCapability): 'success' | 'warning' | 'muted' { return capability.effective ? 'success' : capability.suspended_grant || capability.individual_restriction_active ? 'warning' : 'muted'; }
  privacyCapabilities(summary: StaffPrivacySummary): readonly StaffPrivacyCapability[] { return orderPrivacyPermissions(summary.capabilities ?? []); }
  privacyTotal(summary: StaffPrivacySummary): number { return this.privacyCapabilities(summary).length; }
  privacyAllowed(summary: StaffPrivacySummary): number { return this.privacyCapabilities(summary).filter(capability => capability.effective).length; }
  privacyDenied(summary: StaffPrivacySummary): number { return this.privacyTotal(summary) - this.privacyAllowed(summary); }
  privacyEligibilityMessage(summary: StaffPrivacySummary): string {
    if (summary.account_eligible === false) return 'This account is not currently eligible for privacy permissions.';
    if (summary.staff_eligible === false) return 'Staff access is not currently eligible for privacy permissions.';
    if (summary.active_role === false) return 'No active role currently grants Staff privacy eligibility.';
    return summary.eligible === false ? 'Privacy permissions are currently unavailable for this staff member.' : 'This staff member is eligible for privacy permissions.';
  }
  privacyEligibilityLabel(value: boolean | undefined, presentLabel = 'Eligible', absentLabel = 'Ineligible'): string { return value === true ? presentLabel : absentLabel; }
  privacySuperuserAccessLabel(summary: StaffPrivacySummary): string {
    if (summary.superuser_access_state === 'ELIGIBLE' || summary.superuser_bypass_eligible === true) return 'Eligible';
    if (summary.superuser_access_state === 'INELIGIBLE') return 'Ineligible';
    return 'Not applicable';
  }
  privacySuperuserAccessTone(summary: StaffPrivacySummary): 'success' | 'warning' | 'neutral' {
    return summary.superuser_access_state === 'ELIGIBLE' || summary.superuser_bypass_eligible === true
      ? 'success'
      : summary.superuser_access_state === 'INELIGIBLE' ? 'warning' : 'neutral';
  }
  privacyEligibilityTone(value: boolean | undefined): 'success' | 'warning' { return value === true ? 'success' : 'warning'; }
  privacyRoleLabel(role: string | null | undefined, active: boolean | undefined): string { return active === false ? 'Missing' : active === true && role ? this.roleLabel(role) : 'Not available'; }
  privacyRoleTone(active: boolean | undefined): 'success' | 'warning' | 'neutral' { return active === true ? 'success' : active === false ? 'warning' : 'neutral'; }
  privacyAccessLabel(capability: StaffPrivacyCapability): string { return this.capabilityStateLabel(capability); }
  privacyAssignmentLabel(capability: StaffPrivacyCapability): string {
    const assignments: string[] = [];
    if (capability.role_default) assignments.push('Role default');
    if (capability.suspended_grant) assignments.push('Suspended grant');
    else if (capability.individual_grant_state) assignments.push(capability.individual_grant_state === 'ACTIVE' ? 'Direct grant' : this.humanizePrivacyState(capability.individual_grant_state));
    if (capability.individual_restriction_active) assignments.push('Direct restriction');
    return assignments.join(' · ') || '—';
  }
  capabilityDisplayName(capability: StaffPrivacyCapability): string { return privacyPermissionLabel(capability.code, capability.name); }
  humanizePrivacyState(value: string): string { return value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase()); }
  privacyReadAllowed(): boolean { return this.auth.hasPrivacyAdministration(); }
  roleLabel(role: string | null | undefined): string { return staffRoleLabel(role); }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  staffStateLabel(state: string): string {
    return ({ ACTIVE: 'Active', AWAITING_APPROVAL: 'Awaiting approval', PENDING_INVITATION: 'Pending invitation', EXPIRED: 'Expired invitation', CANCELLED: 'Cancelled invitation', FORMER: 'Former staff', NO_ACCESS: 'No active access', DISABLED: 'Disabled' } as Record<string, string>)[state] ?? state;
  }
  staffStateTone(state: string): 'success' | 'warning' | 'error' | 'neutral' {
    if (state === 'ACTIVE') return 'success';
    if (state === 'EXPIRED' || state === 'CANCELLED' || state === 'DISABLED') return 'error';
    if (state === 'AWAITING_APPROVAL' || state === 'PENDING_INVITATION') return 'warning';
    return 'neutral';
  }
  staffBadgeLabel(state: string): string { return `Staff access: ${this.staffStateLabel(state)}`; }
  accountBadgeLabel(state: string | null): string { return `Account status: ${this.accountStateLabel(state)}`; }
  accountStateLabel(state: string | null): string { return state === 'ACTIVE' ? 'Active' : state === 'PENDING_ACTIVATION' ? 'Pending activation' : state === 'DISABLED' ? 'Disabled' : 'Not provisioned'; }
  accountStateTone(state: string | null): 'success' | 'warning' | 'error' | 'neutral' { return state === 'ACTIVE' ? 'success' : state === 'PENDING_ACTIVATION' ? 'warning' : state === 'DISABLED' ? 'error' : 'neutral'; }
  privacySources(capability: StaffPrivacyCapability): string { return capability.sources.map(source => this.privacySourceLabel(source)).join(', ') || '—'; }
  effectiveCapabilityCodes(capabilities: readonly StaffPrivacyCapability[] | undefined): string { return (capabilities ?? []).filter(item => item.effective).map(item => item.code).join(', ') || '—'; }
  previewCapabilityNames(codes: readonly string[] | undefined, capabilities: readonly StaffPrivacyCapability[] | undefined): string { const names = new Map((capabilities ?? []).map(capability => [capability.code, capability.name])); return (codes ?? []).map(code => privacyPermissionLabel(code, names.get(code))).join(', ') || '—'; }
  rolePreviewCapabilityNames(capabilities: readonly StaffPrivacyCapability[] | undefined): string { return (capabilities ?? []).filter(item => item.effective).map(item => privacyPermissionLabel(item.code, item.name)).join(', ') || '—'; }
  previewAlreadySuspendedGrantNames(preview: StaffRolePrivacyPreview): string { const toSuspend = new Set(preview.grants_to_suspend); return this.previewCapabilityNames(preview.suspended_grants.filter(code => !toSuspend.has(code)), preview.current.capabilities); }
  proposalOperationLabel(operation: string): string { return ({ ONBOARD: 'Administrator onboarding', PROMOTE_EXISTING: 'Administrator promotion', REACTIVATE: 'Administrator reactivation' } as Record<string, string>)[operation] ?? operation; }
  proposalStatusLabel(status: string): string { return ({ PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled', EXPIRED: 'Expired', INVALIDATED: 'Invalidated', EFFECTED: 'Completed' } as Record<string, string>)[status] ?? status; }
  proposalStatusTone(status: string): 'success' | 'warning' | 'error' | 'neutral' { return status === 'APPROVED' || status === 'EFFECTED' ? 'success' : status === 'PENDING' ? 'warning' : status === 'REJECTED' || status === 'CANCELLED' || status === 'EXPIRED' || status === 'INVALIDATED' ? 'error' : 'neutral'; }
  activityLabel(eventType: string, operation: string | null = null): string {
    if (eventType === 'STAFF_ADMIN_PROPOSAL_CREATED') return 'Administrator access requested';
    if (eventType === 'STAFF_ADMIN_PROPOSAL_APPROVED') return operation === 'ONBOARD' ? 'Administrator onboarding approved' : operation === 'REACTIVATE' ? 'Administrator reactivation approved' : 'Administrator promotion approved';
    return ({ STAFF_ROLE_ASSIGNED: 'Role assigned', STAFF_ROLE_REACTIVATED: 'Staff role restored', STAFF_ROLE_REVOKED: 'Staff role revoked', STAFF_ACCESS_ROLE_REVOKED: 'Staff role revoked', STAFF_ACCESS_REACTIVATED: 'Staff access restored', ACCOUNT_REENABLED: 'Account enabled', ACCOUNT_DISABLED: 'Account disabled', PASSWORD_RESET: 'Password reset completed', CREDENTIALS_REVOKED: 'Sessions and credentials revoked', CAPABILITY_PERMISSION_MUTATED: 'Privacy permission changed', STAFF_PRIVACY_GRANT_AUTO_SUSPENDED: 'Privacy grant suspended', STAFF_ROLE_CHANGE_GRANT_SUSPENDED: 'Privacy grant suspended', STAFF_ACCESS_DEACTIVATED: 'Staff access deactivated', STAFF_INVITATION_CANCELLED_LIFECYCLE: 'Staff invitation cancelled', STAFF_INVITATION_RESENT: 'Staff invitation resent', STAFF_REACTIVATION_INVITATION_ISSUED: 'Staff reactivation invitation issued', STAFF_ADMIN_INVITATION_ISSUED: 'Administrator invitation issued', STAFF_ADMIN_PROPOSAL_REJECTED: 'Administrator request rejected', STAFF_ADMIN_PROPOSAL_CANCELLED: 'Administrator request cancelled', STAFF_ADMIN_PROPOSAL_INVALIDATED: 'Administrator request invalidated', STAFF_ADMIN_PROMOTION_EFFECTED: 'Administrator role granted', STAFF_ADMIN_PROPOSAL_EFFECTED: operation === 'REACTIVATE' ? 'Administrator reactivation completed' : 'Administrator role granted', STAFF_EMAIL_CHANGE_REQUESTED: 'Login email change requested', STAFF_EMAIL_CHANGE_CANCELLED: 'Login email change cancelled', STAFF_EMAIL_CHANGED: 'Login email change completed', ADMINISTRATIVE_PASSWORD_RESET_REQUESTED: 'Password reset requested' } as Record<string, string>)[eventType] ?? formatAuditEventLabel(eventType);
  }
  activityGroups(): Array<{ date: string; label: string; events: StaffActivityEvent[] }> {
    const groups = new Map<string, StaffActivityEvent[]>();
    for (const event of this.activity()) {
      const date = new Date(event.occurred_at);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const events = groups.get(key) ?? [];
      events.push(event);
      groups.set(key, events);
    }
    return Array.from(groups, ([date, events]) => ({ date, label: this.activityDateLabel(events[0].occurred_at), events }));
  }
  activityDateLabel(value: string): string { return new Date(value).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); }
  activityActor(event: StaffActivityEvent): string { return event.actor?.display_name || event.actor?.email || 'System'; }
  activityIconPath(eventType: string): string {
    if (eventType.includes('ADMIN')) return 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z';
    if (eventType.includes('REVOKED') || eventType.includes('DEACTIV') || eventType.includes('CANCEL')) return 'M5 12h14';
    if (eventType.includes('ROLE') || eventType.includes('PROMOTION')) return 'M12 3v18M3 12h18';
    if (eventType.includes('INVITATION')) return 'M4 6h16v12H4zM4 7l8 6 8-6';
    if (eventType.includes('PASSWORD') || eventType.includes('CREDENTIAL')) return 'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3';
    if (eventType.includes('EMAIL')) return 'M4 6h16v12H4zM4 7l8 6 8-6';
    if (eventType.includes('PRIVACY') || eventType.includes('CAPABILITY') || eventType === 'STAFF_ROLE_CHANGE_GRANT_SUSPENDED') return 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z';
    return 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2';
  }
  activityTone(eventType: string): 'success' | 'warning' | 'danger' | 'info' { if (eventType.includes('REVOKED') || eventType.includes('CANCEL') || eventType.includes('DISABLE') || eventType.includes('DEACTIV') || eventType.includes('REJECT')) return 'danger'; if (eventType.includes('ASSIGNED') || eventType.includes('REACTIV') || eventType.includes('PROMOTION_EFFECTED') || eventType.includes('PROPOSAL_EFFECTED') || eventType.includes('ENABLE')) return 'success'; if (eventType === 'STAFF_ROLE_CHANGE_GRANT_SUSPENDED') return 'warning'; if (eventType.includes('PROPOSAL') || eventType.includes('INVITATION')) return 'warning'; return 'info'; }
  auditTimelineEvents(): AuditTimelineEvent[] { return this.activity().map(event => { const eventType = event.event_code || event.event_type; const changes = [...((event.previous_role || event.new_role) ? [{ label: 'Role', from: this.roleLabel(event.previous_role), to: this.roleLabel(event.new_role) }] : []), ...(event.capability_code ? [{ label: 'Permission', to: privacyPermissionLabel(event.capability_code) }] : [])]; return { id: event.id, event_type: eventType, title: this.activityLabel(eventType, event.operation), occurred_at: event.occurred_at, actor: this.activityActor(event), reason: this.activityReason(event), outcome: this.activityOutcome(event.outcome), changes, icon_path: this.activityIconPath(eventType), tone: this.activityTone(eventType) }; }); }
  activityReason(event: StaffActivityEvent): string | null { return formatAuditReason(event.reason); }
  activityOutcome(value: string | null): string | null { return formatAuditOutcome(value); }
  retryActivity(): void { const userId = this.detail()?.user_id; if (userId) this.loadActivity(userId); }
  deliveryLabel(status: string | null): string { return status ? status.replaceAll('_', ' ').toLowerCase().replace(/^\w/, value => value.toUpperCase()) : 'Not queued'; }
  hasStaffManagementActions(staff: StaffDetail): boolean { return staff.can_change_role === true || staff.can_propose_administrator_promotion === true || staff.can_reactivate === true; }
  hasInvitationActions(invitations: StaffDetail['invitations']): boolean { return invitations.some(invitation => invitation.can_resend || invitation.can_cancel); }
  hasSecurityActions(staff: StaffDetail): boolean { return staff.can_send_password_reset === true || staff.can_change_login_email === true; }
  hasLifecycleActions(staff: StaffDetail): boolean { return staff.can_deactivate === true || staff.can_disable_account === true || staff.can_enable_account === true; }
  hasAvailableActions(staff: StaffDetail): boolean {
    return this.hasStaffManagementActions(staff) || this.hasInvitationActions(staff.invitations) || this.hasSecurityActions(staff) || this.hasLifecycleActions(staff);
  }
  private closeActionsMenu(): void { this.document.querySelectorAll<HTMLDetailsElement>('details.actions-menu[open]').forEach(menu => menu.removeAttribute('open')); }
  actionTitle(kind: string): string { return ({ 'password-reset': 'Send password reset email?', 'cancel-email-change': 'Cancel login-email change?', 'disable-account': 'Disable account?', 'enable-account': 'Enable account?', promote: 'Request Administrator access?', role: 'Change role?', deactivate: 'Deactivate staff access?', reactivate: 'Reactivate staff access?', resend: 'Resend invitation?', cancel: 'Cancel invitation?' } as Record<string, string>)[kind] ?? 'Confirm action'; }
  actionConfirmLabel(kind: string): string { return kind === 'password-reset' ? 'Send reset email' : kind === 'promote' ? 'Request approval' : this.actionTitle(kind).replace(/\?$/, ''); }
  actionVariant(kind: string): 'primary' | 'destructive' | 'caution' { return kind === 'password-reset' || kind === 'promote' ? 'primary' : kind === 'disable-account' || kind === 'deactivate' || kind === 'cancel' || kind === 'cancel-email-change' ? 'destructive' : 'caution'; }
  actionMessage(kind: string): string { if (kind === 'password-reset') { const email = this.detail()?.login_email; return `A secure password reset link will be sent to:${email ? `\n\n${email}` : ''}\n\nThe current password will remain unchanged until the staff member completes the reset.`; } return ({ 'cancel-email-change': 'The pending login-email change and its verification link will be cancelled. The current login email and Person email remain unchanged.', 'disable-account': 'This staff member will be signed out and unable to sign in until their account is enabled again.\n\nTheir assigned role and permissions will be retained but remain inactive.', 'enable-account': 'This staff member will be able to sign in again. Their retained role and permissions will become effective where eligible.', promote: 'Another Administrator must approve this request before Administrator access is granted.\n\nThe staff member\'s current role will remain unchanged until approval.', role: 'The current role remains until the backend confirms this atomic replacement. Existing sessions will be invalidated.', deactivate: 'This staff member will lose their assigned role and access to the CRM.\n\nTheir account will remain active, but individual privacy grants will be suspended.', reactivate: 'The existing Staff identity and account will be reused. Suspended privacy grants remain suspended, and the staff member must sign in again after access is restored.', resend: 'The current invitation will be superseded and a new email will be queued.', cancel: 'The invitation will become unusable. Person and account identity will remain unchanged.' } as Record<string, string>)[kind] ?? 'Confirm this action.'; }
  confirmInvitationAction(): void {
    const action = this.action();
    if (!action || !this.reason().trim() || this.actionBusy()) return;
    this.actionBusy.set(true); this.actionError.set(null);
    const request: Observable<Record<string, unknown> | StaffReactivationResponse> = action.kind === 'promote'
      ? this.service.createAdministratorProposal('PROMOTE_EXISTING', action.id, this.reason().trim())
      : action.kind === 'role'
        ? this.service.changeStaffRole(action.id, this.selectedRole(), this.reason().trim())
      : action.kind === 'disable-account'
          ? this.service.disableAccount(action.id, this.reason().trim())
          : action.kind === 'enable-account'
            ? this.service.enableAccount(action.id, this.reason().trim())
          : action.kind === 'password-reset'
            ? this.service.sendAdministrativePasswordReset(action.id, this.reason().trim())
      : action.kind === 'cancel-email-change'
          ? this.service.cancelLoginEmailChange(action.id, this.reason().trim())
      : action.kind === 'deactivate'
          ? this.service.deactivateStaff(action.id, this.reason().trim())
          : action.kind === 'reactivate'
            ? this.service.reactivateStaff(action.id, this.selectedRole(), this.reason().trim())
            : action.kind === 'resend'
              ? this.service.resendInvitation(String(action.id), this.reason().trim())
              : this.service.cancelInvitation(String(action.id), this.reason().trim());
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { const requestedRole = this.selectedRole(); const isPendingAdministrator = action.kind === 'reactivate' && requestedRole === 'CRM_ADMIN' && response['invitation_issued'] !== false && response['status'] !== 'EFFECTED'; this.actionBusy.set(false); this.rolePreviewEpoch += 1; this.rolePreview.set(null); this.action.set(null); this.reason.set(''); this.actionError.set(null); this.reload(); if (action.kind === 'role') this.toast.success('Role changed', 'The staff member’s role was replaced and existing sessions were invalidated.'); if (action.kind === 'reactivate' && isPendingAdministrator) this.toast.success('Approval requested', 'The Administrator reactivation request was submitted for independent approval.'); if (action.kind === 'reactivate' && !isPendingAdministrator) this.toast.success('Staff access reactivated', 'Staff access was restored. Suspended privacy grants remain suspended and fresh sign-in is required.'); },
      error: () => { this.actionBusy.set(false); this.actionError.set(action.kind === 'password-reset' ? 'The password-reset email could not be queued.' : action.kind === 'cancel-email-change' ? 'The login-email change could not be cancelled.' : action.kind === 'disable-account' ? 'The account could not be disabled.' : action.kind === 'enable-account' ? 'The account could not be enabled.' : action.kind === 'promote' ? 'The Administrator proposal could not be created.' : action.kind === 'role' ? 'The role could not be changed.' : action.kind === 'deactivate' ? 'Staff access could not be deactivated.' : action.kind === 'reactivate' ? 'Staff reactivation could not be started.' : `Invitation ${action.kind} could not be completed.`); },
    });
  }
  private reload(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading.set(true);
    this.service.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.closeActionsMenu(); this.detail.set(value); this.loading.set(false); this.loadActivity(id); },
      error: () => { this.loading.set(false); this.actionError.set('Staff details could not be refreshed.'); },
    });
  }
  loadActivity(id: number): void {
    this.activityLoading.set(true); this.activityError.set(null);
    this.service.activity(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.activity.set(response.results); this.activityLoading.set(false); },
      error: () => { this.activityLoading.set(false); this.activityError.set('Staff activity could not be loaded.'); },
    });
  }
}
