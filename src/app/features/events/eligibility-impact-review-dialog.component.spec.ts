import { TestBed } from '@angular/core/testing';
import { EligibilityImpactReviewDialogComponent } from './eligibility-impact-review-dialog.component';

describe('EligibilityImpactReviewDialogComponent', () => {
  let component: EligibilityImpactReviewDialogComponent;

  beforeEach(() => {
    component = TestBed.createComponent(EligibilityImpactReviewDialogComponent).componentInstance;
  });

  it('uses friendly registration and effective ticket labels', () => {
    expect(component.lifecycleLabel('PENDING_RECONFIRMATION')).toBe('Pending Reconfirmation');
    expect(component.registrationTone('CONFIRMED', 'STAFF')).toBe('success');
    expect(component.ticketStatusLabel('ISSUED')).toBe('Valid');
    expect(component.ticketStatusTone('ISSUED')).toBe('success');
    expect(component.ticketStatusLabel('REVOKED')).toBe('Invalidated');
    expect(component.ticketStatusTone('REVOKED')).toBe('error');
  });

  it('explains eligibility reasons and removes duplicate explanations', () => {
    expect(component.cancellationReasons([
      'PERSON_TYPE',
      'PERSON_TYPE',
      'ACTIVE_MEMBERSHIP_REQUIRED',
    ])).toEqual([
      'This Person type cannot hold a native Event registration.',
      'An active Membership is required for this Event.',
    ]);
  });

  it('preserves distinct eligibility failures while removing only duplicate explanations', () => {
    expect(component.cancellationReasons([
      'COMMUNITY_ACCESS_REQUIRED',
      'ACTIVE_MEMBERSHIP_REQUIRED',
      'COMMUNITY_ACCESS_REQUIRED',
    ])).toEqual([
      'Community access is required for this Event.',
      'An active Membership is required for this Event.',
    ]);
  });
});
