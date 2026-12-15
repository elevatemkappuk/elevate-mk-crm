import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { RegistrationEligibilityImpactPreview } from '../../core/events/events.types';

@Component({ selector: 'app-eligibility-impact-review-dialog', imports: [CommonModule, CrmDrawerComponent, StatusBadgeComponent], templateUrl: './eligibility-impact-review-dialog.component.html', styleUrl: './eligibility-impact-review-dialog.component.css' })
export class EligibilityImpactReviewDialogComponent {
  readonly preview = input.required<RegistrationEligibilityImpactPreview>();
  readonly busy = input(false);
  readonly stale = input(false);
  readonly refreshing = input(false);
  readonly error = input<string | null>(null);
  readonly confirmed = output<void>();
  readonly refreshRequested = output<void>();
  readonly closed = output<void>();
  policyLabel(key: string): string { return { require_community_access: 'Community access required', require_active_membership: 'Active membership required', require_usable_email: 'Usable email required' }[key] ?? key; }
  lifecycleLabel(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()) : 'Unknown'; }
  registrationTone(status: string, method: string): StatusBadgeTone { return status === 'CONFIRMED' ? 'success' : status === 'PENDING_RECONFIRMATION' ? 'warning' : method === 'NATIVE' || method === 'STAFF' ? 'default' : 'muted'; }
  ticketStatusLabel(status: string | null): string {
    if (status === 'ISSUED') return 'Valid';
    if (status === 'REVOKED' || status === 'REPLACED') return 'Invalidated';
    return status ? this.lifecycleLabel(status) : 'No ticket';
  }
  ticketStatusTone(status: string | null): StatusBadgeTone { return status === 'ISSUED' ? 'success' : status === 'REVOKED' || status === 'REPLACED' ? 'error' : status ? 'warning' : 'muted'; }
  reasonLabel(reason: string): string {
    return {
      ACTIVE_MEMBERSHIP_REQUIRED: 'An active Membership is required for this Event.',
      COMMUNITY_ACCESS_REQUIRED: 'Community access is required for this Event.',
      USABLE_EMAIL_REQUIRED: 'A usable email address is required for this Event.',
      PERSON_ARCHIVED: 'The Person record is archived.',
      PERSON_TYPE: 'This Person type cannot hold a native Event registration.',
      ACCOUNT_INACTIVE: 'The participant account is inactive.',
      IDENTITY_MISMATCH: 'The participant account is not linked to this Person.',
    }[reason] ?? this.lifecycleLabel(reason);
  }
  cancellationReasons(reasons: string[]): string[] { return [...new Set(reasons.map(reason => this.reasonLabel(reason)))]; }
}
