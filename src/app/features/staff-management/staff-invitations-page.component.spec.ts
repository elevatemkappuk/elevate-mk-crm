import '@angular/compiler';

import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { ToastService } from '../../shared/ui/toast.service';
import { StaffInvitationsPageComponent } from './staff-invitations-page.component';

describe('StaffInvitationsPageComponent', () => {
  it('projects shared identity presentation and invitation labels', () => {
    TestBed.configureTestingModule({
      imports: [StaffInvitationsPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: { listInvitations: () => of({ count: 0, next: null, previous: null, results: [] }) } },
        { provide: ToastService, useValue: { success: () => undefined } },
      ],
    });
    const component = TestBed.createComponent(StaffInvitationsPageComponent).componentInstance;
    expect(component.initials('Ada Lovelace')).toBe('AL');
    expect(component.roleLabel('CRM_ADMIN')).toBe('Administrator');
    expect(component.statusLabel('PENDING')).toBe('Pending');
    expect(component.deliveryLabel('DELIVERY_UNCERTAIN')).toBe('Delivery Uncertain');
  });
});
