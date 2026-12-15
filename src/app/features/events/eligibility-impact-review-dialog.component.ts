import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { RegistrationEligibilityImpactPreview } from '../../core/events/events.types';

@Component({ selector: 'app-eligibility-impact-review-dialog', imports: [CommonModule, CrmDrawerComponent], templateUrl: './eligibility-impact-review-dialog.component.html', styleUrl: './eligibility-impact-review-dialog.component.css' })
export class EligibilityImpactReviewDialogComponent {
  readonly preview = input.required<RegistrationEligibilityImpactPreview>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly confirmed = output<void>();
  readonly closed = output<void>();
  policyLabel(key: string): string { return { require_community_access: 'Community access required', require_active_membership: 'Active membership required', require_usable_email: 'Usable email required' }[key] ?? key; }
  reasonLabel(reason: string): string { return reason.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase()); }
}
