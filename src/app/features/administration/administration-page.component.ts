import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';

@Component({
  selector: 'app-administration-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './administration-page.component.html',
  styleUrl: './administration-page.component.css',
})
export class AdministrationPageComponent {
  readonly access = inject(StaffAccessService);
  readonly canManageCategories = () => this.access.hasCapability('EVENTS_CATEGORY_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canManageTags = () => this.access.hasCapability('EVENTS_TAG_MANAGE') || this.access.hasCapability('EVENTS_TAXONOMY_MANAGE');
  readonly canManageFacilities = () => this.access.hasCapability('EVENTS_FACILITY_CATALOGUE_MANAGE');
  readonly canManageLayouts = () => this.access.hasCapability('EVENTS_LAYOUT_CATALOGUE_MANAGE');
}
