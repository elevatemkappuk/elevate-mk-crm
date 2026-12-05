import '@angular/compiler';

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { StaffDetail } from '../../core/staff-management/staff-management.types';
import { AuthService } from '../../core/auth/auth.service';
import { StaffDetailPageComponent } from './staff-detail-page.component';

describe('StaffDetailPageComponent', () => {
  it('loads the staff detail and activity projection', () => {
    const detail = {
      user_id: 1, person_id: 2, display_name: 'Ada Lovelace', login_email: 'a***@e***', crm_role: 'CRM_ADMIN',
      staff_access_state: 'ACTIVE', account_state: 'ACTIVE', invitation_state: null,
      administrator_approval_state: null, protected_account: false, updated_at: null,
      person: { id: 2, first_name: 'Ada', last_name: 'Lovelace', primary_email: 'a***@e***' },
      role_assignments: [], invitations: [], administrator_proposals: [],
      can_propose_administrator_promotion: false, can_change_role: false, can_deactivate: false, can_reactivate: false,
      can_disable_account: false, can_enable_account: false, can_send_password_reset: false, can_change_login_email: false, email_change_requests: [],
      privacy_summary: { status: 'UNAVAILABLE', reason: 'PRIVACY_AUTHORIZATION_REQUIRED' },
    };
    const service = { get: () => of(detail), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.detail()?.display_name).toBe('Ada Lovelace');
    expect(fixture.componentInstance.activity()).toEqual([]);
  });

  it('opens the administrative password-reset confirmation action', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.componentInstance.openAccountAction('password-reset', 1);
    expect(fixture.componentInstance.action()).toEqual({ kind: 'password-reset', id: 1 });
  });

  it('opens the immediate reactivation drawer with a Viewer default and preserved reason state', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.componentInstance.openLifecycleAction('reactivate', 1);
    expect(fixture.componentInstance.action()).toEqual({ kind: 'reactivate', id: 1 });
    expect(fixture.componentInstance.selectedRole()).toBe('CRM_VIEWER');
  });

  it('projects profile tabs, human-readable states and activity labels', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of('activity') } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    expect(fixture.componentInstance.selectedTab()).toBe('activity');
    expect(fixture.componentInstance.staffStateLabel('PENDING_INVITATION')).toBe('Pending invitation');
    expect(fixture.componentInstance.activityLabel('STAFF_ROLE_ASSIGNED')).toBe('Role assigned');
    expect(fixture.componentInstance.activityLabel('STAFF_ADMIN_PROPOSAL_CREATED', 'PROMOTE_EXISTING')).toBe('Administrator access requested');
    expect(fixture.componentInstance.activityLabel('STAFF_ADMIN_PROPOSAL_APPROVED', 'PROMOTE_EXISTING')).toBe('Administrator promotion approved');
    expect(fixture.componentInstance.activityLabel('STAFF_ADMIN_PROMOTION_EFFECTED', 'PROMOTE_EXISTING')).toBe('Administrator role granted');
    expect(fixture.componentInstance.activityLabel('STAFF_ROLE_CHANGE_GRANT_SUSPENDED')).toBe('Privacy grant suspended');
    fixture.componentInstance.activity.set([{ id: 1, event_type: 'CAPABILITY_PERMISSION_MUTATED', event_code: 'STAFF_ROLE_CHANGE_GRANT_SUSPENDED', operation: 'CRM_ROLE_REPLACED', occurred_at: '2026-01-01T12:00:00Z', actor: null, outcome: null, reason: 'Role change requested', previous_role: 'CRM_MANAGER', new_role: 'CRM_VIEWER', capability_code: 'PERSON_DEMOGRAPHIC_READ' }]);
    const suspension = fixture.componentInstance.auditTimelineEvents()[0];
    expect(suspension.title).toBe('Privacy grant suspended');
    expect(suspension.changes).toEqual([{ label: 'Role', from: 'Manager', to: 'Viewer' }, { label: 'Permission', to: 'View demographic information' }]);
    expect(fixture.componentInstance.activityOutcome('EFFECTED')).toBe('Completed');
    const summary = { status: 'AVAILABLE' as const, capabilities: [{ code: 'PERSON_CONTACT_READ', name: 'Technical backend name', effective: false, sources: [], role_default: false, individual_grant_state: 'ACTIVE', individual_restriction_active: true, suspended_grant: false }] };
    expect(fixture.componentInstance.privacyTotal(summary)).toBe(1);
    expect(fixture.componentInstance.privacyAllowed(summary)).toBe(0);
    expect(fixture.componentInstance.privacyDenied(summary)).toBe(1);
    expect(fixture.componentInstance.privacyAssignmentLabel(summary.capabilities[0])).toBe('Direct grant · Direct restriction');
    expect(fixture.componentInstance.capabilityStateLabel(summary.capabilities[0])).toBe('Restricted');
    expect(fixture.componentInstance.capabilityDisplayName(summary.capabilities[0])).toBe('View contact information');
    expect(fixture.componentInstance.privacyCapabilities({ ...summary, capabilities: [{ ...summary.capabilities[0], code: 'PERSON_EXPORT' }, summary.capabilities[0]] }).map(capability => capability.code)).toEqual(['PERSON_CONTACT_READ', 'PERSON_EXPORT']);
    expect(fixture.componentInstance.privacySuperuserAccessLabel({ ...summary, superuser_access_state: 'NOT_APPLICABLE' })).toBe('Not applicable');
    expect(fixture.componentInstance.privacySuperuserAccessLabel({ ...summary, superuser_access_state: 'ELIGIBLE' })).toBe('Eligible');
    expect(fixture.componentInstance.privacySuperuserAccessLabel({ ...summary, superuser_access_state: 'INELIGIBLE' })).toBe('Ineligible');
  });

  it('keeps the current role out of replacement selection', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.componentInstance.detail.set({ crm_role: 'CRM_MANAGER' } as never);
    fixture.componentInstance.action.set({ kind: 'role', id: 1 });
    fixture.componentInstance.selectedRole.set('CRM_VIEWER');
    fixture.componentInstance.selectRole('CRM_MANAGER');
    expect(fixture.componentInstance.selectedRole()).toBe('CRM_VIEWER');
  });

  it('hides the Actions control when the authoritative eligibility flags expose no permitted action', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.componentInstance.detail.set({
      user_id: 1, person_id: 2, display_name: 'Pending staff', login_email: null, crm_role: null,
      staff_access_state: 'NO_ACCESS', account_state: 'PENDING_ACTIVATION', invitation_state: null,
      administrator_approval_state: null, protected_account: false, updated_at: null, person: null,
      role_assignments: [], invitations: [], administrator_proposals: [], email_change_requests: [],
      can_propose_administrator_promotion: false, can_change_role: false, can_deactivate: false, can_reactivate: false,
      can_disable_account: false, can_enable_account: false, can_send_password_reset: false, can_change_login_email: false,
      privacy_summary: { status: 'UNAVAILABLE' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('details.actions-menu')).toBeNull();
  });

  it('shows the same Actions control when one permitted lifecycle action is available', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    fixture.componentInstance.detail.set({ display_name: 'Enabled staff', can_enable_account: true, invitations: [] } as never);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('details.actions-menu')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Enable account');
  });

  it('uses backend-provided eligibility consistently across lifecycle, invitation and security actions', () => {
    const service = { get: () => of(null), activity: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({
      imports: [StaffDetailPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: service },
        { provide: AuthService, useValue: { hasPrivacyAdministration: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })), fragment: of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(StaffDetailPageComponent);
    const base = { invitations: [] } as unknown as StaffDetail;
    expect(fixture.componentInstance.hasAvailableActions({ ...base, can_deactivate: true })).toBe(true);
    expect(fixture.componentInstance.hasAvailableActions({ ...base, can_reactivate: true })).toBe(true);
    expect(fixture.componentInstance.hasAvailableActions({ ...base, can_enable_account: true })).toBe(true);
    expect(fixture.componentInstance.hasAvailableActions({ ...base, invitations: [{ can_resend: true, can_cancel: false } as StaffDetail['invitations'][number]] })).toBe(true);
    expect(fixture.componentInstance.hasAvailableActions({ ...base, can_send_password_reset: true })).toBe(true);
    expect(fixture.componentInstance.hasAvailableActions({ ...base, protected_account: true })).toBe(false);
  });
});
