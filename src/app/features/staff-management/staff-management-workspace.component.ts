import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { StaffOnboardingDrawerComponent } from './staff-onboarding-drawer.component';

@Component({
  selector: 'app-staff-management-workspace',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, StaffOnboardingDrawerComponent],
  templateUrl: './staff-management-workspace.component.html',
  styleUrl: './staff-management-workspace.component.css',
})
export class StaffManagementWorkspaceComponent {
  readonly onboardingOpen = signal(false);
}
