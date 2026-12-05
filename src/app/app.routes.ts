import { Routes } from '@angular/router';

import {
  administrationGuard,
  authGuard,
  loginGuard,
  staffAccessGuard,
  moderationGuard,
  privacyAdministrationGuard,
  legalHoldGuard,
  staffManagementGuard,
  catalogueGuard,
  capabilityGuard,
} from './core/guards/auth.guards';
export const routes: Routes = [
  { path: 'staff/invitation/accept', loadComponent: () => import('./features/staff-management/staff-invitation-accept-page.component').then(m => m.StaffInvitationAcceptPageComponent) },
  { path: 'staff/email-change/verify/:requestId/:token', loadComponent: () => import('./features/auth/staff-email-change-verification-page.component').then(m => m.StaffEmailChangeVerificationPageComponent) },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login-page.component').then((module) => module.LoginPageComponent),
    canActivate: [loginGuard],
  },
  { path: 'forgot-password', loadComponent: () => import('./features/auth/forgot-password-page.component').then((module) => module.ForgotPasswordPageComponent) },
  { path: 'reset-password/:uid/:token', loadComponent: () => import('./features/auth/reset-password-page.component').then((module) => module.ResetPasswordPageComponent) },
  {
    path: 'access-denied',
    loadComponent: () => import('./features/auth/access-denied-page.component').then((module) => module.AccessDeniedPageComponent),
    canActivate: [authGuard],
  },
  {
    path: '',
    loadComponent: () => import('./features/auth/staff-crm-shell-page.component').then((module) => module.StaffCrmShellPageComponent),
    canActivate: [authGuard, staffAccessGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'people',
      },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard-page.component').then(module => module.DashboardPageComponent) },
      { path: 'events', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/events/events-page.component').then(module => module.EventsPageComponent) },
      { path: 'events/new', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_CREATE'] }, loadComponent: () => import('./features/events/event-write-page.component').then(module => module.EventWritePageComponent) },
      { path: 'events/:id/edit', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_EDIT'] }, loadComponent: () => import('./features/events/event-write-page.component').then(module => module.EventWritePageComponent) },
      { path: 'events/:id', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/events/event-detail-page.component').then(module => module.EventDetailPageComponent) },
      { path: 'venues', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/venues/venues-page.component').then(module => module.VenuesPageComponent) },
      { path: 'venues/new', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_VENUE_MANAGE'] }, loadComponent: () => import('./features/venues/venue-write-page.component').then(module => module.VenueWritePageComponent) },
      { path: 'venues/:id/edit', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_VENUE_MANAGE'] }, loadComponent: () => import('./features/venues/venue-write-page.component').then(module => module.VenueWritePageComponent) },
      { path: 'venues/:venueId/spaces/new', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_VENUE_MANAGE'] }, loadComponent: () => import('./features/venues/venue-space-write-page.component').then(module => module.VenueSpaceWritePageComponent) },
      { path: 'venues/:venueId/spaces/:spaceId/edit', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_VENUE_MANAGE'] }, loadComponent: () => import('./features/venues/venue-space-write-page.component').then(module => module.VenueSpaceWritePageComponent) },
      { path: 'venues/:venueId/spaces/:spaceId', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/venues/venue-space-detail-page.component').then(module => module.VenueSpaceDetailPageComponent) },
      { path: 'venues/:id', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/venues/venue-detail-page.component').then(module => module.VenueDetailPageComponent) },
      { path: 'event-series', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/events/event-series-page.component').then(module => module.EventSeriesPageComponent) },
      { path: 'event-series/new', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_SERIES_MANAGE'] }, loadComponent: () => import('./features/events/event-series-write-page.component').then(module => module.EventSeriesWritePageComponent) },
      { path: 'event-series/:id', canActivate: [capabilityGuard], data: { requiredCapabilities: ['EVENTS_READ'] }, loadComponent: () => import('./features/events/event-series-detail-page.component').then(module => module.EventSeriesDetailPageComponent) },
      {
        path: 'marketing/audience-preview',
        loadComponent: () => import('./features/marketing/audience-preview-page.component').then((module) => module.AudiencePreviewPageComponent),
      },
      {
        path: 'marketing/campaigns',
        loadComponent: () => import('./features/marketing/campaigns-page.component').then((module) => module.CampaignsPageComponent),
      },
      {
        path: 'marketing/campaigns/:id',
        loadComponent: () => import('./features/marketing/campaign-detail-page.component').then((module) => module.CampaignDetailPageComponent),
      },
      {
        path: 'moderation',
        loadComponent: () => import('./features/moderation/moderation-queue-page.component').then(module => module.ModerationQueuePageComponent),
        canActivate: [moderationGuard],
      },
      {
        path: 'moderation/:reportId',
        loadComponent: () => import('./features/moderation/moderation-report-page.component').then(module => module.ModerationReportPageComponent),
        canActivate: [moderationGuard],
      },
      {
        path: 'people',
        loadComponent: () => import('./features/people/people-page.component').then((module) => module.PeoplePageComponent),
      },
      {
        path: 'people/new/member',
        loadComponent: () => import('./features/people/person-write-page.component').then((module) => module.PersonWritePageComponent),
        data: { mode: 'member' },
      },
      {
        path: 'people/new/contact',
        loadComponent: () => import('./features/people/person-write-page.component').then((module) => module.PersonWritePageComponent),
        data: { mode: 'contact' },
      },
      {
        path: 'people/:id/edit',
        loadComponent: () => import('./features/people/person-write-page.component').then((module) => module.PersonWritePageComponent),
        data: { mode: 'edit' },
      },
      {
        path: 'people/:id',
        loadComponent: () => import('./features/people/person-detail-page.component').then((module) => module.PersonDetailPageComponent),
      },
      {
        path: 'staff-management',
        canActivate: [staffManagementGuard],
        loadComponent: () => import('./features/staff-management/staff-management-workspace.component').then(m => m.StaffManagementWorkspaceComponent),
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/staff-management/staff-directory-page.component').then(m => m.StaffDirectoryPageComponent) },
          { path: 'invitations', loadComponent: () => import('./features/staff-management/staff-invitations-page.component').then(m => m.StaffInvitationsPageComponent) },
          { path: 'approvals', loadComponent: () => import('./features/staff-management/administrator-proposals-page.component').then(m => m.AdministratorProposalsPageComponent) },
          { path: 'administrator-approvals', loadComponent: () => import('./features/staff-management/administrator-proposals-page.component').then(m => m.AdministratorProposalsPageComponent) },
          { path: ':id', loadComponent: () => import('./features/staff-management/staff-detail-page.component').then(m => m.StaffDetailPageComponent) },
        ],
      },
      {
        path: 'administration',
        loadComponent: () => import('./features/administration/administration-page.component').then((module) => module.AdministrationPageComponent),
        canActivate: [administrationGuard],
      },
      { path: 'administration/event-categories', loadComponent: () => import('./features/administration/event-taxonomy-admin-page.component').then(m => m.EventTaxonomyAdminPageComponent), canActivate: [catalogueGuard], data: { taxonomyKind: 'categories', catalogueAnyCapability: ['EVENTS_CATEGORY_MANAGE', 'EVENTS_TAXONOMY_MANAGE'] } },
      { path: 'administration/event-tags', loadComponent: () => import('./features/administration/event-taxonomy-admin-page.component').then(m => m.EventTaxonomyAdminPageComponent), canActivate: [catalogueGuard], data: { taxonomyKind: 'tags', catalogueAnyCapability: ['EVENTS_TAG_MANAGE', 'EVENTS_TAXONOMY_MANAGE'] } },
      { path: 'administration/catalogue/facilities', loadComponent: () => import('./features/administration/catalogue-admin-page.component').then(m => m.CatalogueAdminPageComponent), canActivate: [catalogueGuard], data: { catalogueKind: 'facilities', catalogueCapability: 'EVENTS_FACILITY_CATALOGUE_MANAGE' } },
      { path: 'administration/catalogue/categories', loadComponent: () => import('./features/administration/catalogue-admin-page.component').then(m => m.CatalogueAdminPageComponent), canActivate: [catalogueGuard], data: { catalogueKind: 'categories', catalogueCapability: 'EVENTS_FACILITY_CATALOGUE_MANAGE' } },
      { path: 'administration/catalogue/layout-types', loadComponent: () => import('./features/administration/catalogue-admin-page.component').then(m => m.CatalogueAdminPageComponent), canActivate: [catalogueGuard], data: { catalogueKind: 'layouts', catalogueCapability: 'EVENTS_LAYOUT_CATALOGUE_MANAGE' } },
      { path: 'administration/catalogue/activity', loadComponent: () => import('./features/administration/catalogue-admin-page.component').then(m => m.CatalogueAdminPageComponent), canActivate: [catalogueGuard], data: { catalogueKind: 'activity', catalogueCapability: 'EVENTS_FACILITY_CATALOGUE_MANAGE,EVENTS_LAYOUT_CATALOGUE_MANAGE' } },
      {
        path: 'privacy-administration',
        loadComponent: () => import('./features/administration/privacy-administration-page.component').then((module) => module.PrivacyAdministrationPageComponent),
        canActivate: [privacyAdministrationGuard],
      },
      {
        path: 'legal-holds',
        loadComponent: () => import('./features/legal-holds/legal-holds-page.component').then((module) => module.LegalHoldsPageComponent),
        canActivate: [legalHoldGuard],
      },
      {
        path: 'imports',
        loadComponent: () => import('./features/imports/historical-imports-page.component').then((module) => module.HistoricalImportsPageComponent),
        canActivate: [administrationGuard],
      },
      {
        path: 'imports/:id',
        loadComponent: () => import('./features/imports/import-batch-page.component').then((module) => module.ImportBatchPageComponent),
        canActivate: [administrationGuard],
      },
      {
        path: 'imports/:id/review/:recordId',
        loadComponent: () => import('./features/imports/import-review-page.component').then((module) => module.ImportReviewPageComponent),
        canActivate: [administrationGuard],
      },
      {
        path: '**',
        redirectTo: 'people',
      },
    ],
  },
];
