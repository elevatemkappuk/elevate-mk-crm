import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { AuthService } from './core/auth/auth.service';
import { AuthenticatedUser } from './core/auth/auth.types';
import { StaffAccessService } from './core/auth/staff-access.service';
import { apiCredentialsInterceptor, csrfHeaderInterceptor } from './core/http/auth-http.interceptors';
import { API_CONFIG } from './core/http/api-config';
import { routes } from './app.routes';
import { capabilityGuard } from './core/guards/auth.guards';

@Component({
  template: '',
})
class DummyRouteComponent {}

const adminUser: AuthenticatedUser = {
  id: 1,
  email: 'admin@example.com',
  person: {
    id: 7,
    first_name: 'Admin',
    last_name: 'User',
    primary_email: 'admin@example.com',
  },
  staff_roles: ['CRM_ADMIN'],
};

const managerUser: AuthenticatedUser = {
  ...adminUser,
  email: 'manager@example.com',
  person: {
    ...adminUser.person,
    first_name: 'Manager',
    primary_email: 'manager@example.com',
  },
  staff_roles: ['CRM_MANAGER'],
};

const viewerUser: AuthenticatedUser = {
  ...adminUser,
  email: 'viewer@example.com',
  person: {
    ...adminUser.person,
    first_name: 'Viewer',
    primary_email: 'viewer@example.com',
  },
  staff_roles: ['CRM_VIEWER'],
};

class MockAuthService {
  private readonly currentUserState = signal<AuthenticatedUser | null>(managerUser);
  private readonly initializedState = signal(true);

  readonly currentUser = this.currentUserState.asReadonly();
  readonly authInitialized = this.initializedState.asReadonly();
  readonly hasStaffAccess = computed(() => (this.currentUser()?.staff_roles.length ?? 0) > 0);
  readonly isCrmAdmin = computed(() => this.canAccessAdministration(this.currentUser()));
  readonly hasPrivacyAdministration = () => false;
  readonly hasPrivacyAuditRead = () => false;
  readonly hasLegalHoldAdministration = () => false;

  logout = () => of(void 0);

  setUser(user: AuthenticatedUser | null): void {
    this.currentUserState.set(user);
  }

  canAccessAdministration(user: AuthenticatedUser | null = this.currentUser()): boolean {
    return user?.staff_roles.includes('CRM_ADMIN') ?? false;
  }

  getAuthorizedRoute(user: AuthenticatedUser | null = this.currentUser()): string {
    if (!user) {
      return '/login';
    }

    return this.hasStaffAccess() ? '/' : '/access-denied';
  }
}

describe('app routes', () => {
  let auth: MockAuthService;
  let router: Router;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([apiCredentialsInterceptor, csrfHeaderInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: 'http://localhost:8000/api/v1' } },
        { provide: AuthService, useClass: MockAuthService },
        { provide: StaffAccessService, useValue: { hasCapability: () => true, isReady: () => true } },
      ],
    });

    auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    router = TestBed.inject(Router);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('scopes the empty-path Sponsor Management shell to Sponsor URLs without a parent capability guard', () => {
    const crmShell = routes.find(route => route.path === '' && route.children?.some(child => child.path === 'dashboard'));
    const sponsorShell = crmShell?.children?.find(child => child.path === '' && child.children?.some(nested => nested.path === 'sponsor-management'));
    const childPaths = sponsorShell?.children?.map(child => child.path) ?? [];

    expect(sponsorShell).toBeDefined();
    expect(sponsorShell?.canActivate).toBeUndefined();
    expect(childPaths).toEqual(expect.arrayContaining(['sponsor-management', 'sponsors/dashboard', 'sponsors', 'sponsorship-arrangements', 'historical-sponsor-recognitions']));
    expect(childPaths).not.toContain('people');
    expect(childPaths).not.toContain('events');
  });

  it('lands CRM staff on the dashboard instead of capability-gated People', () => {
    const crmShell = routes.find(route => route.path === '' && route.children?.some(child => child.path === 'dashboard'));
    const defaultChild = crmShell?.children?.find(child => child.path === '' && child.pathMatch === 'full');

    expect(defaultChild?.redirectTo).toBe('dashboard');
  });

  it('guards People and Marketing routes with their privacy capabilities', () => {
    const crmShell = routes.find(route => route.path === '' && route.children?.some(child => child.path === 'dashboard'));
    const peopleRoutes = crmShell?.children?.filter(route => route.path?.startsWith('people')) ?? [];
    const marketingRoutes = crmShell?.children?.filter(route => route.path?.startsWith('marketing')) ?? [];

    expect(peopleRoutes).toHaveLength(5);
    expect(peopleRoutes.every(route => route.canActivate?.includes(capabilityGuard))).toBe(true);
    expect(peopleRoutes.every(route => (route.data?.['requiredCapabilities'] as string[]).includes('PERSON_DEMOGRAPHIC_READ'))).toBe(true);
    expect(marketingRoutes).toHaveLength(3);
    expect(marketingRoutes.every(route => route.canActivate?.includes(capabilityGuard))).toBe(true);
    expect(marketingRoutes.every(route => (route.data?.['requiredCapabilities'] as string[]).includes('PERSON_CONTACT_READ'))).toBe(true);
  });

  it('registers arrangement creation before the parameterised and directory routes', () => {
    const crmShell = routes.find(route => route.path === '' && route.children?.some(child => child.path === 'dashboard'));
    const sponsorShell = crmShell?.children?.find(child => child.path === '' && child.children?.some(nested => nested.path === 'sponsor-management'));
    const arrangementPaths = sponsorShell?.children?.map(child => child.path).filter(path => path?.startsWith('sponsorship-arrangements')) ?? [];

    expect(arrangementPaths.slice(0, 4)).toEqual([
      'sponsorship-arrangements/new',
      'sponsorship-arrangements/:id/edit',
      'sponsorship-arrangements/:id',
      'sponsorship-arrangements',
    ]);
  });

  async function stabilize(harness: RouterTestingHarness) {
    await harness.fixture.whenStable();
    harness.detectChanges();
    flushPendingEventParticipationRequests();
    for (const request of httpTesting.match((candidate) => candidate.url.includes('/audit-history/'))) {
      request.flush({ count: 0, next: null, previous: null, results: [] });
    }
    for (const request of httpTesting.match((candidate) => candidate.url.includes('/notes/'))) {
      request.flush({ count: 0, next: null, previous: null, results: [] });
    }
    for (const request of httpTesting.match((candidate) => candidate.url.includes('/brevo-integration/'))) {
      request.flush({
        provider: 'BREVO',
        marketing_preference: { channel: 'EMAIL', state: 'UNKNOWN', source: null, recorded_at: null, recorded_by_id: null },
        integration: { status: 'NOT_CONNECTED', reason_code: 'BREVO_NO_ACTIVE_REFERENCE', title: 'Not connected to Brevo', explanation: 'No active Brevo connection is recorded for this person.', can_reconcile: false },
      });
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function flushPendingEventParticipationRequests() {
    for (const request of httpTesting.match((candidate) => candidate.url.includes('/event-participations/'))) {
      request.flush({ results: [] });
    }
  }

  function expectDefaultPeopleRequest() {
    for (const path of ['industries', 'interests', 'skills', 'tags']) {
      for (const request of httpTesting.match(`http://localhost:8000/api/v1/${path}/`)) request.flush([]);
    }
    return httpTesting.expectOne((request) => {
      return (
        request.url === 'http://localhost:8000/api/v1/people/' &&
        !request.params.has('q') &&
        request.params.get('record_state') === 'active' &&
        request.params.get('ordering') === 'last_name' &&
        request.params.get('page') === '1' &&
        request.params.get('page_size') === '25'
      );
    });
  }

  function expectDefaultDashboardRequest() {
    return httpTesting.expectOne('http://localhost:8000/api/v1/dashboard/');
  }

  function expectPersonOverviewRequest(personId: number) {
    return httpTesting.expectOne(`http://localhost:8000/api/v1/people/${personId}/overview/`);
  }

  it('redirects the CRM root to the dashboard for authenticated staff', async () => {
    auth.setUser(managerUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');

    expectDefaultDashboardRequest().flush({
      overview: { total_people: 0, active_members: 0, contacts: 0, former_members: 0 },
      growth: { people_by_month: [], members_by_month: [] },
      community_profile: { top_locations: [], top_industries: [], age_ranges: [] },
      marketing: { active_campaigns: 0, ready_in_brevo: 0, needs_attention: 0 },
      attention: { imports_needing_review: 0, archived_people: 0, campaigns_needing_attention: 0 },
    });

    expect(router.url).toBe('/dashboard');
    expect(harness.routeNativeElement?.textContent).toContain('Dashboard');
  });

  it('allows people for CRM admin', async () => {
    auth.setUser(adminUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectDefaultPeopleRequest().flush({ count: 0, next: null, previous: null, results: [] });

    expect(router.url).toBe('/people');
    expect(harness.routeNativeElement?.textContent).toContain('Search');
  });

  it('allows people for CRM manager', async () => {
    auth.setUser(managerUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectDefaultPeopleRequest().flush({ count: 0, next: null, previous: null, results: [] });

    expect(router.url).toBe('/people');
    expect(harness.routeNativeElement?.textContent).toContain('Search');
  });

  it('allows people for CRM viewer', async () => {
    auth.setUser(viewerUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectDefaultPeopleRequest().flush({ count: 0, next: null, previous: null, results: [] });

    expect(router.url).toBe('/people');
    expect(harness.routeNativeElement?.textContent).toContain('Search');
  });

  it('allows CRM staff to reach the person detail route', async () => {
    auth.setUser(viewerUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people/44');

    expectPersonOverviewRequest(44).flush({
      person: {
        id: 44,
        first_name: 'Ama',
        last_name: 'Amoah',
        primary_email: 'ama@example.com',
        mobile: '0991000001',
        location: 'Lilongwe',
        age_range: '',
        gender: '',
        archived_at: null,
        created_at: '2026-08-30T09:00:00Z',
        updated_at: '2026-08-30T09:15:00Z',
      },
      relationship: {
        type: 'CONTACT',
        label: 'Contact',
      },
      membership: null,
    });
    await stabilize(harness);

    expect(router.url).toBe('/people/44');
    expect(harness.routeNativeElement?.textContent).toContain('Ama Amoah');
    expect(harness.routeNativeElement?.textContent).toContain('Back to People');
    expect(harness.routeNativeElement?.textContent).toContain('Personal details');
    expect(harness.routeNativeElement?.textContent).toContain('Membership');
  });

  it('renders Staff Management inside the shared CRM shell', async () => {
    auth.setUser(adminUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/staff-management');

    const request = httpTesting.expectOne((candidate) => candidate.url === 'http://localhost:8000/api/v1/staff/directory/');
    request.flush({ count: 0, next: null, previous: null, results: [] });
    await stabilize(harness);

    expect(router.url).toBe('/staff-management');
    expect(harness.routeNativeElement?.textContent).toContain('Staff CRM');
    expect(harness.routeNativeElement?.textContent).toContain('Staff Management');
  });

  it('keeps the eligible staff-management exception inside the shell', async () => {
    auth.setUser({ ...managerUser, staff_roles: [], access: { staff_management: true } });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/staff-management/administrator-approvals');

    const request = httpTesting.expectOne((candidate) => candidate.url === 'http://localhost:8000/api/v1/staff/administrator-proposals/');
    request.flush({ count: 0, next: null, previous: null, results: [] });
    httpTesting.match((candidate) => candidate.url === 'http://localhost:8000/api/v1/staff/directory/').forEach((directoryRequest) => directoryRequest.flush({ count: 0, next: null, previous: null, results: [] }));
    await stabilize(harness);

    expect(router.url).toBe('/staff-management/administrator-approvals');
    expect(harness.routeNativeElement?.textContent).toContain('Staff CRM');
    expect(harness.routeNativeElement?.querySelector('.nav-link-active')?.textContent).toContain('Staff Management');
  });

  it('blocks direct administration navigation for non-admin staff', async () => {
    auth.setUser(managerUser);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/administration');

    expect(router.url).toBe('/access-denied');
    expect(harness.routeNativeElement?.textContent).toContain('Staff CRM access is not assigned.');
  });
});
