import '@angular/compiler';

import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../core/auth/auth.service';
import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { StaffInvitationAcceptPageComponent } from './staff-invitation-accept-page.component';

describe('StaffInvitationAcceptPageComponent', () => {
  it('uses the existing account authentication path before acceptance', () => {
    const service = {
      inspectInvitation: () => of({ usable: true, existing_account: true, display_name: 'Ada Lovelace', login_email: 'ada@example.com', role_code: 'CRM_VIEWER', expires_at: '2030-01-01T00:00:00Z' }),
      acceptInvitation: vi.fn(() => of({ detail: 'accepted', user_id: 10 })),
    };
    const auth = { currentUser: () => null, login: vi.fn(() => of({})), logout: vi.fn(() => of(void 0)) };
    TestBed.configureTestingModule({ imports: [StaffInvitationAcceptPageComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: AuthService, useValue: auth }, { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ invitation: 'invitation-1', token: 'safe-token-value-1234567890' })) } }] });
    const fixture = TestBed.createComponent(StaffInvitationAcceptPageComponent);
    fixture.componentInstance.form.setValue({ email: 'person@example.com', password: 'Existing-password-123!', confirm_password: '' });
    fixture.componentInstance.accept();
    expect(auth.login).toHaveBeenCalled();
  });

  it('keeps password errors hidden until interaction or submission', () => {
    const service = {
      inspectInvitation: () => of({ usable: true, existing_account: false, display_name: 'Ada Lovelace', login_email: 'ada@example.com', role_code: 'CRM_VIEWER', expires_at: '2030-01-01T00:00:00Z' }),
      acceptInvitation: vi.fn(() => of({ detail: 'accepted', user_id: 10 })),
    };
    TestBed.configureTestingModule({ imports: [StaffInvitationAcceptPageComponent], providers: [{ provide: StaffManagementService, useValue: service }, { provide: AuthService, useValue: { currentUser: () => null } }, { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ invitation: 'invitation-1', token: 'safe-token-value-1234567890' })) } }] });
    const fixture = TestBed.createComponent(StaffInvitationAcceptPageComponent);
    const component = fixture.componentInstance;
    component.form.controls.password.setValue('first-password');
    component.form.controls.confirm_password.setValue('different-password');

    expect(component.showMismatch()).toBe(false);
    component.form.controls.confirm_password.markAsTouched();
    expect(component.showMismatch()).toBe(true);
  });
});
