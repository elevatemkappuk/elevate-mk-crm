import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { AuthenticatedUser } from '../../core/auth/auth.types';
import { apiCredentialsInterceptor, csrfHeaderInterceptor } from '../../core/http/auth-http.interceptors';
import { API_CONFIG } from '../../core/http/api-config';
import { PersonDetailPageComponent } from './person-detail-page.component';
import { PeoplePageComponent } from './people-page.component';

const apiBaseUrl = 'http://localhost:8000/api/v1';

const managerUser: AuthenticatedUser = {
  id: 2,
  email: 'manager@example.com',
  person: {
    id: 6,
    first_name: 'Morgan',
    last_name: 'Manager',
    primary_email: 'manager@example.com',
  },
  staff_roles: ['CRM_MANAGER'],
};

const firstPerson = {
  id: 11,
  first_name: 'Amina',
  last_name: 'Zulu',
  primary_email: 'amina@example.com',
  mobile: '991000001',
  location: 'Lilongwe',
  age_range: '',
  gender: '',
  archived_at: null,
  created_at: '2026-08-29T12:00:00Z',
  updated_at: '2026-08-29T12:00:00Z',
};

const secondPerson = {
  id: 12,
  first_name: 'Brian',
  last_name: 'Archive',
  primary_email: null,
  mobile: '',
  location: '',
  age_range: '',
  gender: '',
  archived_at: '2026-08-28T08:00:00Z',
  created_at: '2026-08-01T10:00:00Z',
  updated_at: '2026-08-28T08:00:00Z',
};

class MockAuthService {
  readonly authInitialized = signal(true).asReadonly();
  readonly currentUser = signal<AuthenticatedUser | null>(managerUser).asReadonly();
  readonly hasPrivacyAuditRead = signal(false).asReadonly();
  readonly hasLegalHoldAdministration = () => false;
  ensureCsrfToken() { return of('spec-csrf-token'); }
}

class MockStaffAccessService {
  readonly exportEnabled = signal(true);
  refreshCalls = 0;
  isReady(): boolean { return true; }
  hasCapability(code: string): boolean { return code === 'PERSON_CONTACT_READ' || (code === 'PERSON_EXPORT' && this.exportEnabled()); }
  refresh(): Observable<null> {
    this.refreshCalls += 1;
    this.exportEnabled.set(false);
    return of(null);
  }
}

@Component({
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
class DummyShellComponent {}

describe('PeoplePageComponent', () => {
  let httpTesting: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: DummyShellComponent,
            children: [
              { path: 'people', component: PeoplePageComponent },
              { path: 'people/:id', component: PersonDetailPageComponent },
            ],
          },
        ]),
        provideHttpClient(withInterceptors([apiCredentialsInterceptor, csrfHeaderInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl } },
        { provide: AuthService, useClass: MockAuthService },
        { provide: StaffAccessService, useClass: MockStaffAccessService },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    try {
      httpTesting.verify();
    } finally {
      window.localStorage.clear();
      window.sessionStorage.clear();
      TestBed.resetTestingModule();
    }
  });

  function expectPeopleRequest(expected: {
    q: string;
    record_state: string;
    ordering: string;
    page: string;
    page_size: string;
  }) {
    for (const path of ['industries', 'interests', 'skills', 'tags']) {
      for (const request of httpTesting.match(`${apiBaseUrl}/${path}/`)) request.flush([]);
    }
    return httpTesting.expectOne((request) => {
      return (
        request.url === `${apiBaseUrl}/people/` &&
        (expected.q ? request.params.get('q') === expected.q : !request.params.has('q')) &&
        request.params.get('record_state') === expected.record_state &&
        request.params.get('ordering') === expected.ordering &&
        request.params.get('page') === expected.page &&
        request.params.get('page_size') === expected.page_size
      );
    });
  }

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

  it('loads API data and renders returned person fields', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    const request = expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    });
    request.flush({
      count: 1,
      next: null,
      previous: null,
      results: [firstPerson],
    });

    harness.detectChanges();
    const text = harness.routeNativeElement?.textContent ?? '';

    expect(text).toContain('Amina Zulu');
    expect(text).toContain('amina@example.com');
    expect(text).toContain('991000001');
    expect(text).toContain('Lilongwe');
  });

  it('shows export controls only for the effective export capability', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');
    expectPeopleRequest({
      q: '', record_state: 'active', ordering: 'last_name', page: '1', page_size: '25',
    }).flush({ count: 0, next: null, previous: null, results: [] });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.export-actions')).not.toBeNull();
  });

  it('does not show export controls when the effective export capability is absent', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');
    expectPeopleRequest({
      q: '', record_state: 'active', ordering: 'last_name', page: '1', page_size: '25',
    }).flush({ count: 0, next: null, previous: null, results: [] });
    (TestBed.inject(StaffAccessService) as unknown as MockStaffAccessService).exportEnabled.set(false);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.export-actions')).toBeNull();
  });

  it('refreshes effective access and hides exports after a backend authorization denial', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');
    expectPeopleRequest({
      q: '', record_state: 'active', ordering: 'last_name', page: '1', page_size: '25',
    }).flush({ count: 0, next: null, previous: null, results: [] });
    harness.detectChanges();

    (harness.routeNativeElement?.querySelector('.export-actions button') as HTMLButtonElement).click();
    const exportRequest = httpTesting.expectOne((request) => request.url === `${apiBaseUrl}/people/export/`);
    exportRequest.flush(new Blob([JSON.stringify({ detail: 'PERSON_EXPORT is required.' })], { type: 'application/json' }), { status: 403, statusText: 'Forbidden' });
    await harness.fixture.whenStable();
    harness.detectChanges();

    const access = TestBed.inject(StaffAccessService) as unknown as MockStaffAccessService;
    expect(access.refreshCalls).toBe(1);
    expect(harness.routeNativeElement?.querySelector('.export-actions')).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('You do not have permission to export these People.');
  });

  it('search sends q to the backend and resets page to 1', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people?page=3');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '3',
      page_size: '25',
    }).flush({
      count: 1,
      next: null,
      previous: 'prev',
      results: [firstPerson],
    });

    harness.detectChanges();
    const input = harness.routeNativeElement?.querySelector('#people-search') as HTMLInputElement;
    input.value = 'ama';
    input.dispatchEvent(new Event('input'));
    harness.routeNativeElement?.querySelector('form.search')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await stabilize(harness);

    expect(router.url).toBe('/people?q=ama');

    expectPeopleRequest({
      q: 'ama',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 1,
      next: null,
      previous: null,
      results: [firstPerson],
    });
  });

  it('restores search and filters from the URL', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people?q=ama&record_state=archived&ordering=-updated_at&page=2&page_size=50');

    const request = expectPeopleRequest({
      q: 'ama',
      record_state: 'archived',
      ordering: '-updated_at',
      page: '2',
      page_size: '50',
    });
    request.flush({
      count: 51,
      next: 'next',
      previous: 'prev',
      results: [secondPerson],
    });

    await stabilize(harness);
    const host = harness.routeNativeElement as HTMLElement;

    expect((host.querySelector('#people-search') as HTMLInputElement).value).toBe('ama');
    expect((host.querySelector('.record-control select') as HTMLSelectElement).value).toBe(
      'archived',
    );
    expect((host.querySelector('.ordering-control select') as HTMLSelectElement).value).toBe(
      '-updated_at',
    );
    expect((host.querySelector('.size-control select') as HTMLSelectElement).value).toBe(
      '50',
    );
    expect(host.textContent).toContain('Page 2 of 2');
  });

  it('record state and ordering changes update the URL and backend query', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 1,
      next: null,
      previous: null,
      results: [firstPerson],
    });

    harness.detectChanges();
    const host = harness.routeNativeElement as HTMLElement;
    const recordState = host.querySelector('.record-control select') as HTMLSelectElement;
    recordState.value = 'all';
    recordState.dispatchEvent(new Event('change'));
    await stabilize(harness);

    expect(router.url).toBe('/people?record_state=all');

    expectPeopleRequest({
      q: '',
      record_state: 'all',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 2,
      next: null,
      previous: null,
      results: [firstPerson, secondPerson],
    });

    const ordering = host.querySelector('.ordering-control select') as HTMLSelectElement;
    ordering.value = '-updated_at';
    ordering.dispatchEvent(new Event('change'));
    await stabilize(harness);

    expect(router.url).toBe('/people?record_state=all&ordering=-updated_at');

    expectPeopleRequest({
      q: '',
      record_state: 'all',
      ordering: '-updated_at',
      page: '1',
      page_size: '25',
    }).flush({
      count: 2,
      next: null,
      previous: null,
      results: [secondPerson, firstPerson],
    });
  });

  it('page size and pagination navigation update the URL and reload data', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 30,
      next: 'next',
      previous: null,
      results: [firstPerson],
    });

    harness.detectChanges();
    let host = harness.routeNativeElement as HTMLElement;
    const pageSize = host.querySelector('.size-control select') as HTMLSelectElement;
    pageSize.value = '50';
    pageSize.dispatchEvent(new Event('change'));
    await stabilize(harness);

    expect(router.url).toBe('/people?page_size=50');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '50',
    }).flush({
      count: 60,
      next: 'next',
      previous: null,
      results: [firstPerson],
    });

    await stabilize(harness);
    host = harness.routeNativeElement as HTMLElement;

    const nextButton = Array.from(host.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Next',
    ) as HTMLButtonElement;
    nextButton.click();
    await stabilize(harness);

    expect(router.url).toBe('/people?page=2&page_size=50');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '2',
      page_size: '50',
    }).flush({
      count: 60,
      next: null,
      previous: 'prev',
      results: [secondPerson],
    });
  });

  it('shows a neutral empty state', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people?q=missing');

    expectPeopleRequest({
      q: 'missing',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No people match these filters.');
  });

  it('shows an inline API error state', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({}, { status: 500, statusText: 'Server Error' });

    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('People could not be loaded right now.');
  });

  it('routes row links to the person detail page', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/people');

    expectPeopleRequest({
      q: '',
      record_state: 'active',
      ordering: 'last_name',
      page: '1',
      page_size: '25',
    }).flush({
      count: 1,
      next: null,
      previous: null,
      results: [firstPerson],
    });

    harness.detectChanges();
    const link = harness.routeNativeElement?.querySelector('.row-link') as HTMLAnchorElement;
    link.click();
    await Promise.resolve();

    await harness.navigateByUrl(link.getAttribute('href') ?? '/people/11');

    httpTesting.expectOne(`${apiBaseUrl}/people/11/overview/`).flush({
      person: firstPerson,
      relationship: {
        type: 'CONTACT',
        label: 'Contact',
      },
      membership: null,
    });
    await stabilize(harness);

    expect(router.url).toBe('/people/11');
    expect(harness.routeNativeElement?.textContent).toContain('Amina Zulu');
    expect(harness.routeNativeElement?.textContent).toContain('Personal details');
  });
});
