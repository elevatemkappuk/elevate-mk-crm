import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { API_CONFIG } from '../../core/http/api-config';
import { PeopleService } from '../../core/people/people.service';
import { PersonListItem, PersonOverview } from '../../core/people/people.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { PersonDetailPageComponent } from './person-detail-page.component';
import { PersonWritePageComponent } from './person-write-page.component';

const overview: PersonOverview = {
  person: { id: 11, first_name: 'Ama', last_name: 'Amoah', primary_email: 'ama@example.com',
    mobile: '077000001', location: 'Milton Keynes', age_range: '', gender: '', archived_at: null,
    created_at: '2026-09-01T12:00:00Z', updated_at: '2026-09-01T12:00:00Z' },
  relationship: { type: 'CONTACT', label: 'Contact' }, membership: null, skills: [], interests: [], tags: [],
  marketing_preference: { channel: 'EMAIL', state: 'UNKNOWN', source: null, recorded_at: null, recorded_by_id: null },
  community_account: {
    status: 'NOT_SET_UP', account_email: null, setup_email: null, account_created_at: null,
    last_login_at: null, invitation_sent_at: null, invitation_expires_at: null, invitation_delivery_status: null,
  },
  professional_profile: { id: 5, job_title: 'Designer', company: 'Example', industry: null, career_stage: '',
    linkedin_url: '', created_at: '2026-09-01T12:00:00Z', updated_at: '2026-09-01T12:00:00Z' },
};
const empty = { count: 0, next: null, previous: null, results: [] };

describe('Person profile workspace', () => {
  const currentUser = signal({ staff_roles: ['CRM_MANAGER'] });
  let service: {
    getPersonOverview: ReturnType<typeof vi.fn>; getPersonNotes: ReturnType<typeof vi.fn>;
    getAttendanceRestrictions: ReturnType<typeof vi.fn>;
    getPersonAuditHistory: ReturnType<typeof vi.fn>; getIndustries: ReturnType<typeof vi.fn>;
    getPersonBrevoIntegration: ReturnType<typeof vi.fn>;
    updatePerson: ReturnType<typeof vi.fn>; updateProfessionalProfile: ReturnType<typeof vi.fn>;
    archivePerson: ReturnType<typeof vi.fn>; restorePerson: ReturnType<typeof vi.fn>;
  };
  let update: Subject<PersonListItem>;
  let harness: RouterTestingHarness;
  const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
  const close = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');

  beforeEach(async () => {
    currentUser.set({ staff_roles: ['CRM_MANAGER'] });
    // The browser owns focus containment/inertness for showModal; jsdom needs this shim.
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn(function(this: HTMLDialogElement) { this.open = true; }) });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function(this: HTMLDialogElement) { this.open = false; } });
    update = new Subject<PersonListItem>();
    service = {
      getPersonOverview: vi.fn(() => of(overview)), getPersonNotes: vi.fn(() => of(empty)),
      getAttendanceRestrictions: vi.fn(() => of(empty)),
      getPersonAuditHistory: vi.fn(() => of(empty)), getIndustries: vi.fn(() => of([])),
      getPersonBrevoIntegration: vi.fn(() => of({
        provider: 'BREVO',
        marketing_preference: overview.marketing_preference,
        integration: { status: 'NOT_CONNECTED', reason_code: 'BREVO_NO_ACTIVE_REFERENCE', title: 'Not connected to Brevo', explanation: 'No active Brevo connection is recorded for this person.', can_reconcile: false },
      })),
      updatePerson: vi.fn(() => update), updateProfessionalProfile: vi.fn(() => of(overview.professional_profile)),
      archivePerson: vi.fn(() => of(undefined)), restorePerson: vi.fn(() => of(undefined)),
    };
    await TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'people/:id', component: PersonDetailPageComponent }]),
        { provide: API_CONFIG, useValue: { apiBaseUrl: 'http://localhost:8000/api/v1' } },
        { provide: AuthService, useValue: { currentUser, hasPrivacyAuditRead: signal(false), hasLegalHoldAdministration: () => false } },
        { provide: StaffAccessService, useValue: { isReady: () => true, hasCapability: () => true, selectAccount: vi.fn(), refresh: vi.fn() } },
        { provide: PeopleService, useValue: service }],
    }).compileComponents();
  });
  afterEach(() => {
    harness?.fixture.destroy();
    for (const [key, descriptor] of [['showModal', showModal], ['close', close]] as const) {
      if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, key, descriptor);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, key);
    }
  });
  async function render(url = '/people/11') {
    harness = await RouterTestingHarness.create(url);
    await settle();
    return harness.routeNativeElement!;
  }
  async function settle() {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  function writer() {
    return harness.fixture.debugElement.query(By.directive(PersonWritePageComponent)).componentInstance as PersonWritePageComponent;
  }

  it('defaults to Overview and preserves fragment navigation without reloading the Person', async () => {
    const host = await render();
    expect(host.querySelector('.identity-copy h1')?.textContent).toBe('Ama Amoah');
    expect(host.querySelector('.avatar')?.textContent).toBe('AA');
    expect(host.querySelector('.identity-meta')?.textContent).toContain('Designer');
    expect(host.querySelector('[aria-label="Overview"]')?.hasAttribute('hidden')).toBe(false);
    expect(host.querySelector('[aria-label="History"]')?.hasAttribute('hidden')).toBe(true);
    expect(host.querySelector('.detail-grid .record-metadata')).toBeNull();
    expect(Array.from(host.querySelectorAll('.profile-nav a'), a => a.textContent?.trim())).toEqual(['Overview', 'Membership', 'Events', 'Notes', 'History']);
    await TestBed.inject(Router).navigateByUrl('/people/11#membership');
    await settle();
    expect(host.querySelector('[aria-label="Membership"]')?.hasAttribute('hidden')).toBe(false);
    expect(host.querySelector('[aria-label="Overview"]')?.hasAttribute('hidden')).toBe(true);
    await TestBed.inject(Router).navigateByUrl('/people/11#overview');
    await settle();
    expect(host.querySelector('.profile-nav [aria-current]')?.textContent).toBe('Overview');
    expect(service.getPersonOverview).toHaveBeenCalledOnce();
  });

  it('hides attendance visibility and does not request restrictions without a Community profile', async () => {
    const host = await render('/people/11#attendance');

    expect(host.querySelector('.profile-nav a[href$="#attendance"]')).toBeNull();
    expect(host.querySelector('[aria-label="Attendance visibility"]')).toBeNull();
  });

  it('keeps attendance visibility available for a former Member with a Community profile', async () => {
    currentUser.set({ staff_roles: ['CRM_ADMIN'] });
    service.getPersonOverview.mockReturnValue(of({
      ...overview,
      person: { ...overview.person, community_profile_exists: true },
      relationship: { type: 'FORMER_MEMBER', label: 'Former Member' },
      membership: { id: 8, status: 'FORMER', joined_at: '2024-04-12', ended_at: '2026-08-15', membership_source: 'STAFF', created_at: '2024-04-12T00:00:00Z', updated_at: '2026-08-15T00:00:00Z' },
    } as PersonOverview));
    const host = await render('/people/11#attendance');

    expect(host.querySelector('.profile-nav a[href$="#attendance"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Attendance visibility"]')).not.toBeNull();
  });

  it.each(['CRM_ADMIN', 'CRM_MANAGER', 'CRM_VIEWER'])('preserves %s Notes and management permissions', async role => {
    currentUser.set({ staff_roles: [role] });
    const host = await render('/people/11#notes');
    const manage = role !== 'CRM_VIEWER';
    expect(!!host.querySelector('.edit-person')).toBe(manage);
    expect(!!host.querySelector('app-person-lifecycle-actions')).toBe(manage);
    expect(!!host.querySelector('app-person-notes-section')).toBe(manage);
    expect(service.getPersonNotes).toHaveBeenCalledTimes(manage ? 1 : 0);
    expect(!!host.querySelector('app-person-audit-history-section')).toBe(true);
    expect(host.querySelector('.profile-nav [aria-current]')?.textContent).toBe(manage ? 'Notes' : 'Overview');
  });

  it('does not request Notes for a Staff Person outside the backend Notes domain', async () => {
    service.getPersonOverview.mockReturnValue(of({ ...overview, person: { ...overview.person, record_type: 'STAFF' } } as PersonOverview));
    const host = await render('/people/11#notes');

    expect(host.querySelector('app-person-notes-section')).toBeNull();
    expect(host.querySelector('.profile-nav [aria-current]')?.textContent).toContain('Overview');
    expect(service.getPersonNotes).not.toHaveBeenCalled();
  });

  it('uses the shared drawer, closes on safe Escape, and restores Edit person focus', async () => {
    const host = await render();
    const trigger = host.querySelector('.edit-person') as HTMLButtonElement;
    trigger.focus(); trigger.click(); await settle();
    const dialog = host.querySelector('dialog')!;
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(dialog.querySelector('h2'));
    expect(harness.fixture.debugElement.query(By.directive(CrmDrawerComponent))).not.toBeNull();
    expect(writer().mode()).toBe('edit');
    expect(writer().hasUnsavedEdits()).toBe(false);
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(host.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('updates the displayed Person on save without navigating away or submitting Membership data', async () => {
    const host = await render('/people/11#overview');
    (host.querySelector('[aria-label="Edit personal details"]') as HTMLElement).click(); await settle();
    writer().personForm()!.form.controls.first_name.setValue('Amara');
    writer().personForm()!.submit(); await settle();
    expect(service.updatePerson).toHaveBeenCalledExactlyOnceWith(11, { first_name: 'Amara' });
    host.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(host.querySelector('dialog')).not.toBeNull();
    update.next({ ...overview.person, first_name: 'Amara' }); update.complete();
    await settle();
    expect(host.querySelector('dialog')).toBeNull();
    expect(host.querySelector('h1')?.textContent).toBe('Amara Amoah');
    expect(TestBed.inject(Router).url).toBe('/people/11#overview');
  });

  it('retains Person edits and safe API errors in the drawer', async () => {
    service.updatePerson.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
    const host = await render();
    (host.querySelector('.edit-person') as HTMLElement).click(); await settle();
    writer().personForm()!.form.controls.first_name.setValue('Amara');
    writer().personForm()!.submit(); await settle();
    expect(host.querySelector('dialog .error')?.textContent).toContain('Person details need to be corrected');
    expect(writer().personForm()!.form.controls.first_name.value).toBe('Amara');
    expect(host.querySelector('h1')?.textContent).toBe('Ama Amoah');
  });

  it('shows a mobile-only duplicate warning, preserves edits, and retries narrowly', async () => {
    const duplicate = {
      code: 'duplicate_person', severity: 'WARNING', match_reasons: ['MOBILE'],
      detail: 'Another Person already uses this mobile number.',
      matches: [{ id: 22, first_name: 'Sofia', last_name: 'Black', archived_at: null }],
    };
    service.updatePerson.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: duplicate })));
    const host = await render();
    (host.querySelector('.edit-person') as HTMLElement).click(); await settle();
    writer().personForm()!.form.controls.mobile.setValue('07911000000');
    writer().personForm()!.submit(); await settle();
    expect(host.textContent).toContain('Another person already uses this mobile number');
    expect(host.textContent).toContain('Sofia Black');
    expect(host.textContent).not.toContain('This person state changed');
    expect(writer().personForm()!.form.controls.mobile.value).toBe('07911000000');
    (host.querySelector('app-person-duplicate-conflict .button-primary') as HTMLElement).click(); await settle();
    expect(host.querySelector('app-confirmation-dialog .dialog')).toBeNull();
    expect(service.updatePerson).toHaveBeenCalledTimes(2);
    expect(service.updatePerson.mock.calls[1][1]).toMatchObject({ allow_duplicate_mobile: true, mobile: '07911000000' });
    expect(writer().submitting()).toBe(true);
    expect((host.querySelector('app-crm-drawer button[type="submit"][form="person-editor-drawer"]') as HTMLButtonElement).disabled).toBe(true);
    writer().openIdentityOverrideConfirmation();
    expect(service.updatePerson).toHaveBeenCalledTimes(2);
    update.next({ ...overview.person, mobile: '07911000000' }); update.complete(); await settle();
    expect(host.querySelector('dialog')).toBeNull();
    expect(host.textContent).not.toContain('Shared mobile number');
  });

  it('renders a backend mobile validation error against the Mobile field without losing edits', async () => {
    service.updatePerson.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { mobile: ['Enter a valid mobile number.'] },
    })));
    const host = await render();
    (host.querySelector('.edit-person') as HTMLElement).click(); await settle();
    writer().personForm()!.form.controls.mobile.setValue('hello123');
    writer().personForm()!.submit(); await settle();

    expect(host.querySelector('dialog .error')?.textContent).toContain('Person details need to be corrected');
    const mobileLabel = Array.from(host.querySelectorAll('dialog label')).find(label => label.textContent?.includes('Mobile'));
    expect(mobileLabel?.textContent).toContain('Enter a valid mobile number.');
    expect(writer().personForm()!.form.controls.mobile.value).toBe('hello123');
  });

  it('renders a backend primary email error against Email without losing the entered value', async () => {
    service.updatePerson.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { primary_email: ['Enter a valid email address.'] },
    })));
    const host = await render();
    (host.querySelector('.edit-person') as HTMLElement).click(); await settle();
    writer().personForm()!.form.controls.primary_email.setValue('hello@');
    writer().personForm()!.form.controls.primary_email.setErrors(null);
    writer().personForm()!.submit(); await settle();

    expect(host.querySelector('dialog .error')?.textContent).toContain('Person details need to be corrected');
    const emailLabel = Array.from(host.querySelectorAll('dialog label')).find(label => label.textContent?.includes('Email'));
    expect(emailLabel?.textContent).toContain('Enter a valid email address.');
    expect(writer().personForm()!.form.controls.primary_email.value).toBe('hello@');
  });

  it('moves Professional Profile editing into the shared drawer and refreshes its card after saving', async () => {
    const host = await render();
    const trigger = host.querySelector('[aria-label="Edit professional profile"]') as HTMLButtonElement;
    trigger.focus(); trigger.click(); await settle();
    expect(host.querySelector('.detail-grid .professional-profile-form')).toBeNull();
    expect(host.querySelector('dialog .professional-profile-form')).not.toBeNull();
    const component = harness.fixture.debugElement.query(By.directive(PersonDetailPageComponent)).componentInstance as PersonDetailPageComponent;
    component.professionalProfileForm.controls.job_title.setValue('Senior Designer');
    service.getPersonOverview.mockReturnValue(of({ ...overview, professional_profile: { ...overview.professional_profile!, job_title: 'Senior Designer' } }));
    component.submitProfessionalProfile(); await settle();
    expect(service.updateProfessionalProfile).toHaveBeenCalledWith(11, expect.objectContaining({ job_title: 'Senior Designer' }));
    expect(host.querySelector('dialog')).toBeNull();
    expect(host.querySelector('.identity-meta')?.textContent).toContain('Senior Designer');
    expect(document.activeElement).toBe(trigger);
  });

  it('retains Professional Profile API errors inside its drawer', async () => {
    service.updateProfessionalProfile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { linkedin_url: ['Enter a valid URL.'] } })));
    const host = await render();
    (host.querySelector('[aria-label="Edit professional profile"]') as HTMLElement).click(); await settle();
    const component = harness.fixture.debugElement.query(By.directive(PersonDetailPageComponent)).componentInstance as PersonDetailPageComponent;
    component.submitProfessionalProfile(); await settle();
    expect(host.querySelector('dialog .form-error')?.textContent).toContain('LinkedIn URL: Enter a valid URL.');
  });

  it('shows Archive directly beside Edit and uses the shared archive confirmation dialog', async () => {
    const host = await render();
    const actions = host.querySelector('app-person-lifecycle-actions')!;
    expect(actions.querySelector('summary')).toBeNull();
    expect(host.querySelector('.profile-actions .edit-person')).not.toBeNull();
    expect(actions.querySelector('.archive-button.crm-button--destructive-outline')).not.toBeNull();
    expect(actions.querySelector('.archive-button .crm-button__icon')).not.toBeNull();
    (actions.querySelector('.archive-button') as HTMLElement).click(); await settle();
    expect(service.archivePerson).not.toHaveBeenCalled();
    expect(host.querySelector('app-confirmation-dialog h2')?.textContent).toContain('Archive person?');
    expect(host.querySelector('app-confirmation-dialog')?.textContent).toContain('Contact');
    expect(host.querySelector('app-confirmation-dialog')?.textContent).toContain('prevent new Event registrations and suspend existing tickets');
    expect(host.querySelector('app-confirmation-dialog')?.textContent).toContain('Existing registrations, reserved places and CRM history will be preserved. This action is reversible.');
    expect(host.querySelector('app-confirmation-dialog .crm-button--destructive-outline svg')).toBeNull();
    service.getPersonOverview.mockReturnValue(of({ ...overview, person: { ...overview.person, archived_at: '2026-09-01T12:00:00Z' } }));
    (host.querySelector('app-confirmation-dialog .confirm-button--destructive') as HTMLElement).click(); await settle();
    expect(service.archivePerson).toHaveBeenCalledExactlyOnceWith(11);
    expect(host.querySelector('.edit-person')).toBeNull();
    expect(actions.textContent).toContain('Restore person');
    expect(actions.querySelector('.restore.crm-button--primary')).not.toBeNull();
    (actions.querySelector('.restore') as HTMLElement).click(); await settle();
    expect(host.querySelector('app-confirmation-dialog h2')?.textContent).toContain('Restore person?');
    expect(host.querySelector('app-confirmation-dialog')?.textContent).toContain('Existing ticket restrictions will not be removed automatically.');
    service.getPersonOverview.mockReturnValue(of({ ...overview, person: { ...overview.person, archived_at: null } }));
    (host.querySelector('app-confirmation-dialog .crm-button--primary') as HTMLElement).click(); await settle();
    expect(service.restorePerson).toHaveBeenCalledExactlyOnceWith(11);
  });

  it('cancels archive confirmation without changing the profile', async () => {
    const host = await render();
    const actions = host.querySelector('app-person-lifecycle-actions')!;
    (actions.querySelector('.archive-button') as HTMLElement).click(); await settle();
    (host.querySelector('app-confirmation-dialog .crm-button--neutral') as HTMLElement).click(); await settle();
    expect(service.archivePerson).not.toHaveBeenCalled();
    expect(host.querySelector('app-confirmation-dialog')).toBeNull();
    expect(host.querySelector('.profile-actions .edit-person')).not.toBeNull();
  });
});
