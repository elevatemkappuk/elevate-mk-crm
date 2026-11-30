import '@angular/compiler';

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { StaffDirectoryPageComponent } from './staff-directory-page.component';

describe('StaffDirectoryPageComponent', () => {
  it('maps role and account identifiers to human-readable labels', () => {
    const service = { list: () => of({ count: 0, next: null, previous: null, results: [] }) };
    TestBed.configureTestingModule({ imports: [StaffDirectoryPageComponent], providers: [provideRouter([]), { provide: StaffManagementService, useValue: service }] });
    const component = TestBed.createComponent(StaffDirectoryPageComponent).componentInstance;
    expect(component.roleLabel('CRM_ADMIN')).toBe('Administrator');
    expect(component.accountLabel('PENDING_ACTIVATION')).toBe('Pending activation');
    expect(component.accountTone('DISABLED')).toBe('error');
    expect(component.stateLabel({ staff_access_state: 'AWAITING_APPROVAL' } as any)).toBe('Awaiting approval');
    expect(component.stateLabel({ staff_access_state: 'PENDING_INVITATION' } as any)).toBe('Pending invitation');
    expect(component.stateLabel({ staff_access_state: 'EXPIRED' } as any)).toBe('Expired invitation');
    expect(component.stateLabel({ staff_access_state: 'CANCELLED' } as any)).toBe('Cancelled invitation');
    expect(component.initials('Ada Lovelace')).toBe('AL');
    expect(component.canOpen({ user_id: 5 } as any)).toBe(true);
    expect(component.canOpen({ user_id: null } as any)).toBe(false);
  });

  it('loads the read-only directory and exposes pagination state', () => {
    const service = { list: () => of({ count: 1, next: null, previous: null, results: [{
      user_id: 1, person_id: 2, display_name: 'Ada Lovelace', login_email: 'a***@e***', crm_role: 'CRM_ADMIN',
      staff_access_state: 'ACTIVE', account_state: 'ACTIVE', invitation_state: null,
      administrator_approval_state: null, protected_account: false, updated_at: null,
    }] }) };
    TestBed.configureTestingModule({
      imports: [StaffDirectoryPageComponent],
      providers: [provideRouter([]), { provide: StaffManagementService, useValue: service }],
    });
    const fixture = TestBed.createComponent(StaffDirectoryPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.count()).toBe(1);
    expect(fixture.componentInstance.rows()[0].display_name).toBe('Ada Lovelace');
  });
});
