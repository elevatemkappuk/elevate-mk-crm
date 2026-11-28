import '@angular/compiler';

import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../core/auth/auth.service';
import { StaffManagementService } from '../../core/staff-management/staff-management.service';
import { ToastService } from '../../shared/ui/toast.service';
import { AdministratorProposalsPageComponent } from './administrator-proposals-page.component';

describe('AdministratorProposalsPageComponent', () => {
  const proposal = {
    public_id: 'proposal-1',
    operation: 'ONBOARD',
    status: 'PENDING',
    requested_role: 'Administrator',
    target_name: 'Ada Lovelace',
    proposed_by_id: 7,
    approved_by_id: null,
    reason: 'Operational coverage',
    created_at: '2026-01-01T10:00:00Z',
    expires_at: '2026-02-01T10:00:00Z',
    permitted_actions: ['approve', 'reject'],
  };

  function create(action = vi.fn()): AdministratorProposalsPageComponent {
    const refreshRequested = new Subject<void>();
    TestBed.configureTestingModule({
      imports: [AdministratorProposalsPageComponent],
      providers: [
        { provide: StaffManagementService, useValue: { administratorProposals: () => of({ results: [], next: null, previous: null }), administratorProposal: () => of(proposal), administratorProposalAction: action, list: () => of({ results: [], count: 0, next: null, previous: null }), requestRefresh: () => undefined, refreshRequested } },
        { provide: AuthService, useValue: { currentUser: () => ({ id: 7 }) } },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
      ],
    });
    return TestBed.createComponent(AdministratorProposalsPageComponent).componentInstance;
  }

  it('builds a review detail list from backend-provided fields only', () => {
    const component = create();
    expect(component.detailItems(proposal).map(item => item.label)).toEqual([
      'Staff member', 'Requested operation', 'Requested role', 'Requesting Administrator', 'Requested', 'Expires',
    ]);
    expect(component.isRequester(proposal)).toBe(true);
  });

  it('keeps approval actions contextual and distinguishes status outcomes', () => {
    const component = create();
    expect(component.operationLabel('ONBOARD')).toBe('Onboard Administrator');
    expect(component.statusLabel('CANCELLED')).toBe('Cancelled');
    expect(component.statusTone('REJECTED')).toBe('error');
    expect(component.orderedActions(['approve', 'reject'])).toEqual(['reject', 'approve']);
    expect(component.initials('Ada Lovelace')).toBe('AL');
  });

  it('submits approval without a reason and requires one for rejection or cancellation', () => {
    const action = vi.fn(() => of(proposal));
    const component = create(action);
    component.begin(proposal, 'approve');
    expect(action).toHaveBeenCalledWith('proposal-1', 'approve', '');
    component.begin(proposal, 'reject');
    component.confirm();
    expect(component.decisionError()).toBe('A decision reason is required.');
    component.updateReason('Independent rejection reason.');
    component.confirm();
    expect(action).toHaveBeenLastCalledWith('proposal-1', 'reject', 'Independent rejection reason.');
  });
});
