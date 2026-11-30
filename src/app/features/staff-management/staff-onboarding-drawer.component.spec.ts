import '@angular/compiler';

import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { ToastService } from '../../shared/ui/toast.service';
import { StaffOnboardingDrawerComponent } from './staff-onboarding-drawer.component';

describe('StaffOnboardingDrawerComponent', () => {
  it('loads the authoritative role options for the invitation workflow', () => {
    const service = {
      onboardingRoles: () => of({ results: [{ code: 'CRM_VIEWER', name: 'CRM Viewer', administrator_approval_required: false }] }),
      validateOnboarding: () => of({ eligible: true, requested_role: 'CRM_VIEWER', submission_available: false, unavailable_reason: 'Invitation lifecycle pending.' }),
      submitOnboarding: () => of({ public_id: 'invitation', intended_email: 'person@example.com', expires_at: '2030-01-01T00:00:00Z', delivery: 'PENDING' }),
    };
    TestBed.configureTestingModule({ imports: [StaffOnboardingDrawerComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: ToastService, useValue: { success: vi.fn() } }] });
    const fixture = TestBed.createComponent(StaffOnboardingDrawerComponent);
    expect(fixture.componentInstance.result()).toBeNull();
    expect(fixture.componentInstance.roles()[0].code).toBe('CRM_VIEWER');
  });

  it('uses one submission action and clears stale validation after person edits', () => {
    const service = { onboardingRoles: () => of({ results: [] }), validateOnboarding: () => of({ eligible: true }), submitOnboarding: () => of({}) };
    TestBed.configureTestingModule({ imports: [StaffOnboardingDrawerComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: ToastService, useValue: { success: vi.fn() } }] });
    const component = TestBed.createComponent(StaffOnboardingDrawerComponent).componentInstance;
    component.result.set({ eligible: true });
    component.personChanged();
    expect(component.result()).toBeNull();
    expect(component.personEdited()).toBe(true);
  });

  it('requires an onboarding reason only for Administrator requests', () => {
    const service = { onboardingRoles: () => of({ results: [] }) };
    TestBed.configureTestingModule({ imports: [StaffOnboardingDrawerComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: ToastService, useValue: { success: vi.fn() } }] });
    const component = TestBed.createComponent(StaffOnboardingDrawerComponent).componentInstance;
    expect(component.form.controls.reason.hasError('required')).toBe(false);
    component.form.controls.role_code.setValue('CRM_ADMIN');
    expect(component.form.controls.reason.hasError('required')).toBe(true);
    component.form.controls.role_code.setValue('CRM_MANAGER');
    expect(component.form.controls.reason.hasError('required')).toBe(false);
  });

  it('notifies and closes after successful Administrator submission', () => {
    const service = { onboardingRoles: () => of({ results: [] }), submitOnboarding: () => of({}) };
    const toast = { success: vi.fn() };
    TestBed.configureTestingModule({ imports: [StaffOnboardingDrawerComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: ToastService, useValue: toast }] });
    const component = TestBed.createComponent(StaffOnboardingDrawerComponent).componentInstance;
    let closed = false;
    component.closed.subscribe(() => { closed = true; });
    component['completeSubmission']({ role_code: 'CRM_ADMIN', reason: 'Operations', first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.com' });
    expect(toast.success).toHaveBeenCalledWith('Approval requested', 'The Administrator access request has been submitted for independent approval.');
    expect(closed).toBe(true);
    expect(component.submitted()).toBe(false);
  });
});
