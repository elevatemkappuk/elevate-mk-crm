import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { EventsService } from '../../core/events/events.service';
import { PeopleService } from '../../core/people/people.service';
import { EventParticipantsSectionComponent } from './event-participants-section.component';
import { EventParticipationRecord } from '../../core/events/events.types';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/http/api-config';
import { ToastService } from '../../shared/ui/toast.service';

describe('EventParticipantsSectionComponent', () => {
  let fixture: ComponentFixture<EventParticipantsSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventParticipantsSectionComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }), queryParamMap: convertToParamMap({}) }, queryParamMap: NEVER } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventParticipantsSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.componentInstance.active.set(true);
    fixture.componentInstance.loading.set(false);
    fixture.componentInstance.configLoading.set(false);
  });

  it('creates a participant workspace without exposing credential fields', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('ciphertext');
    expect(fixture.nativeElement.textContent).not.toContain('credential');
  });

  it('uses the backend-projected contact capability for participant search guidance', () => {
    const component = fixture.componentInstance;
    const capability = vi.spyOn(component.access, 'hasCapability').mockReturnValue(false);
    expect(component.participantSearchPlaceholder()).toBe('Participant name');
    expect(component.participantSearchGuidance()).toBe('Search People by name to select a participant.');
    expect(component.participantSearchEmptyMessage()).toBe('Try another name, or create a new Contact.');
    const authorizedFixture = TestBed.createComponent(EventParticipantsSectionComponent);
    authorizedFixture.componentRef.setInput('eventId', 7);
    capability.mockReturnValue(true);
    authorizedFixture.detectChanges();
    const authorizedComponent = authorizedFixture.componentInstance;
    expect(authorizedComponent.participantSearchPlaceholder()).toBe('Participant name or email');
    expect(authorizedComponent.participantSearchGuidance()).toBe('Search People by name or email to select a participant.');
    expect(authorizedComponent.participantSearchEmptyMessage()).toBe('Try another name or email address, or create a new Contact.');
  });

  it('opens a backend impact preview after the ordinary save requires confirmation', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.config.set({ registration_method: 'NATIVE', eligibility_policy: {}, capacity: 20, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 });
    vi.spyOn(service, 'updateRegistration').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['eligibility_impact_confirmation_required'] } })));
    const preview = { event_id: 7, base_revision: 4, proposed_policy: { require_active_membership: true }, affected_count: 1, affected: [{ participation_id: 9, person: { id: 2, display_name: 'A. Example' }, registration_method: 'NATIVE', registration_status: 'CONFIRMED', ticket_status: 'ISSUED', cancellation_reasons: ['ACTIVE_MEMBERSHIP_REQUIRED'] }], impact_token: 'temporary-test-token', expires_in: 900 };
    vi.spyOn(service, 'previewRegistrationEligibilityImpact').mockReturnValue(of(preview));
    component.saveConfig({ eligibility_policy: preview.proposed_policy }, true);
    expect(component.eligibilityImpactPreview()).toEqual(preview);
    expect(component.eligibilityImpactConfirming()).toBe(false);
  });

  it('requires explicit confirmation and refreshes authoritative data after applying an impact preview', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.config.set({ registration_method: 'NATIVE', eligibility_policy: {}, capacity: 20, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 });
    const preview = { event_id: 7, base_revision: 4, proposed_policy: { require_active_membership: true }, affected_count: 1, affected: [], impact_token: 'temporary-test-token', expires_in: 900 };
    vi.spyOn(service, 'previewRegistrationEligibilityImpact').mockReturnValue(of(preview));
    vi.spyOn(service, 'updateRegistration').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['eligibility_impact_confirmation_required'] } })));
    vi.spyOn(service, 'confirmRegistrationEligibilityImpact').mockReturnValue(of({ event_id: 7, config_revision: 5, affected_count: 1, cancelled_count: 1, tickets_revoked: 1, notifications_queued: 1 }));
    vi.spyOn(service, 'participants').mockReturnValue(of({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: 20, remaining_capacity: 20, pending_reconfirmations: 0 } }));
    vi.spyOn(service, 'getRegistration').mockReturnValue(of({ event_id: 7, config: component.config() }));
    component.saveConfig({ eligibility_policy: preview.proposed_policy }, true);
    component.confirmEligibilityImpact();
    expect(service.confirmRegistrationEligibilityImpact).toHaveBeenCalledWith(7, expect.objectContaining({ impact_token: 'temporary-test-token', confirm: true }));
    expect(component.eligibilityImpactPreview()).toBeNull();
  });

  it('warns and refreshes the authoritative configuration when confirmation meets a stale revision', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const toast = TestBed.inject(ToastService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    const currentConfig = { registration_method: 'NATIVE', eligibility_policy: {}, capacity: 20, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 } as any;
    const latestConfig = { ...currentConfig, revision: 5 };
    const oldPreview = { event_id: 7, base_revision: 4, proposed_policy: { require_active_membership: true }, affected_count: 1, affected: [], impact_token: 'stale-token', expires_in: 900 };
    const freshPreview = { ...oldPreview, base_revision: 5, impact_token: 'fresh-token' };
    component.config.set(currentConfig);
    vi.spyOn(service, 'updateRegistration').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['eligibility_impact_confirmation_required'] } })));
    vi.spyOn(service, 'previewRegistrationEligibilityImpact').mockReturnValueOnce(of(oldPreview)).mockReturnValueOnce(of(freshPreview));
    vi.spyOn(service, 'confirmRegistrationEligibilityImpact').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { revision: ['The registration configuration changed; refresh and retry.'] } })));
    vi.spyOn(service, 'getRegistration').mockReturnValue(of({ event_id: 7, config: latestConfig }));
    const warning = vi.spyOn(toast, 'warning');

    component.saveConfig({ eligibility_policy: oldPreview.proposed_policy }, true);
    component.confirmEligibilityImpact();

    expect(warning).toHaveBeenCalledWith('Registration settings have changed. Review the latest settings and try again.');
    expect(service.getRegistration).not.toHaveBeenCalled();
    expect(service.confirmRegistrationEligibilityImpact).toHaveBeenCalledTimes(1);
    expect(component.config()?.revision).toBe(4);
    expect(component.registrationConfigStale()).toBe(true);
    expect(component.eligibilityImpactStale()).toBe(true);
    expect(component.eligibilityImpactPreview()?.impact_token).toBe('');
    expect(component.eligibilityImpactConfirming()).toBe(false);

    component.refreshEligibilityImpact();

    expect(service.getRegistration).toHaveBeenCalledWith(7);
    expect(service.previewRegistrationEligibilityImpact).toHaveBeenLastCalledWith(7, { expected_revision: 5, eligibility_policy: oldPreview.proposed_policy });
    expect(component.config()?.revision).toBe(5);
    expect(component.registrationConfigStale()).toBe(false);
    expect(component.eligibilityImpactPreview()?.impact_token).toBe('fresh-token');
    expect(component.eligibilityImpactStale()).toBe(false);
  });

  it('uses specific warning messages for expired and changed-participant previews', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const toast = TestBed.inject(ToastService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    const config = { registration_method: 'NATIVE', eligibility_policy: {}, capacity: 20, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 } as any;
    const preview = { event_id: 7, base_revision: 4, proposed_policy: { require_active_membership: true }, affected_count: 1, affected: [], impact_token: 'temporary-token', expires_in: 900 };
    component.config.set(config);
    vi.spyOn(service, 'updateRegistration').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['eligibility_impact_confirmation_required'] } })));
    vi.spyOn(service, 'previewRegistrationEligibilityImpact').mockReturnValue(of(preview));
    vi.spyOn(service, 'getRegistration').mockReturnValue(of({ event_id: 7, config }));
    const confirm = vi.spyOn(service, 'confirmRegistrationEligibilityImpact');
    const warning = vi.spyOn(toast, 'warning');

    confirm.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['The eligibility impact preview has expired.'] } })));
    component.saveConfig({ eligibility_policy: preview.proposed_policy }, true);
    component.confirmEligibilityImpact();
    expect(warning).toHaveBeenCalledWith('This impact preview has expired. Review a fresh preview before confirming.');
    component.refreshEligibilityImpact();

    confirm.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { eligibility_impact: ['The affected registrations changed; review the impact again.'] } })));
    component.confirmEligibilityImpact();
    expect(warning).toHaveBeenCalledWith('The affected registrations changed. Review a fresh impact preview before confirming.');
  });

  it('reloads the latest settings and clears the stale configuration warning without saving', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const config = { registration_method: 'NATIVE', eligibility_policy: {}, capacity: 20, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 } as any;
    component.config.set(config);
    component.registrationConfigStale.set(true);
    component.settingsDraftDirty.set(true);
    vi.spyOn(service, 'getRegistration').mockReturnValue(of({ event_id: 7, config: { ...config, revision: 5 } }));
    const update = vi.spyOn(service, 'updateRegistration');

    component.reloadRegistrationSettings();

    expect(component.registrationConfigStale()).toBe(false);
    expect(component.settingsDraftDirty()).toBe(false);
    expect(component.config()?.revision).toBe(5);
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the registration draft and disables saving after a registration revision conflict', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const config = { registration_method: 'NATIVE', eligibility_policy: {}, capacity: 10, registration_open_at: null, registration_close_at: null, cancellation_deadline: null, is_paused: false, revision: 4 } as any;
    component.config.set(config);
    component.settingsDrawerOpen.set(true);
    component.settingsDraftDirty.set(true);
    vi.spyOn(service, 'updateRegistration').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { revision: ['The registration configuration changed; refresh and retry.'] } })));

    component.saveConfig({ capacity: 12 }, true);

    expect(component.registrationConfigStale()).toBe(true);
    expect(component.settingsDraftError()).toBe('Registration settings have changed. Reload the latest settings before continuing.');
    expect(component.settingsConflictMessage()).toContain('Registration settings have changed');
    expect(component.settingsDrawerOpen()).toBe(true);
  });

  it('renders exactly one footer warning for each revision conflict type', () => {
    const component = fixture.componentInstance;
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: {}, revision: 4 } as any);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: true, revision: 2, updated_at: '2026-12-16T12:00:00Z' });
    component.settingsDrawerOpen.set(true);

    component.registrationConfigStale.set(true);
    component.configError.set('Registration settings have changed. Reload the latest settings before continuing.');
    component.settingsDraftError.set('Registration settings have changed. Reload the latest settings before continuing.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="alert"]').length).toBe(1);

    component.registrationConfigStale.set(false);
    component.configError.set(null);
    component.settingsDraftError.set(null);
    component.attendeeDiscoveryStale.set(true);
    component.attendeeDiscoveryError.set('Attendee discovery settings changed. Reload the latest setting before saving.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="alert"]').length).toBe(1);
  });

  it('uses singular wording for one occupied place', () => {
    expect(fixture.componentInstance.capacityPlacesLabel(1)).toBe('1 place');
    expect(fixture.componentInstance.capacityPlacesLabel(2)).toBe('2 places');
  });

  it('does not expose native lifecycle actions for historical participation', () => {
    const item = { id: 1, event_id: 7, person: { id: 4, first_name: 'Historic', last_name: 'Person', primary_email: null }, status: 'REGISTERED', registration_lifecycle: null, registration_method: null, registration_version: 0, reconfirmation_version: 0, reconfirmation_deadline: null, registered_at: null, ticket: null };
    expect(fixture.componentInstance.isNativeParticipation(item)).toBe(false);
    expect(fixture.componentInstance.lifecycleLabel(null)).toBe('Historical');
  });

  it('uses readable participant table labels and a standard em dash', () => {
    expect(fixture.componentInstance.registrationSourceLabel('STAFF')).toBe('Staff');
    expect(fixture.componentInstance.registrationSourceLabel('NATIVE')).toBe('Community');
    expect(fixture.componentInstance.registrationSourceLabel('EXTERNAL')).toBe('External');
    expect(fixture.componentInstance.registrationSourceLabel('EVENTBRITE')).toBe('Eventbrite');
    expect(fixture.componentInstance.registrationSourceLabel(null)).toBe('Historical');
    expect(fixture.componentInstance.reconfirmationLabel(null)).toBe('—');
  });

  it('shortens ticket references in the table while retaining the source value', () => {
    const reference = 'ticket_1234567890abcdef';
    expect(fixture.componentInstance.ticketReferenceLabel(reference)).toBe('ticket_1…cdef');
    expect(reference).toBe('ticket_1234567890abcdef');
  });

  it('does not present unavailable native registration as unlimited capacity', () => {
    fixture.componentInstance.config.set(null);
    expect(fixture.componentInstance.remainingPlaces({ total_going: 0, occupied_capacity: 0, capacity: null, remaining_capacity: null, pending_reconfirmations: 0 })).toBe('Unavailable');
  });

  it('shows unavailable remaining places for cancelled Events', () => {
    fixture.componentRef.setInput('event', { status: 'CANCELLED' } as any);
    expect(fixture.componentInstance.remainingPlaces({ total_going: 0, occupied_capacity: 0, capacity: 10, remaining_capacity: null, pending_reconfirmations: 0 })).toBe('—');
  });

  it('keeps registered-on data separate from reconfirmation presentation', () => {
    const item = { registered_at: '2026-12-01T18:30:00Z', reconfirmation_deadline: '2026-12-03T18:30:00Z', registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'STAFF' } as any;
    expect(item.registered_at).not.toBe(item.reconfirmation_deadline);
    expect(fixture.componentInstance.registrationSourceLabel(item.registration_method)).toBe('Staff');
    expect(fixture.componentInstance.lifecycleLabel(item.registration_lifecycle)).toBe('Pending Reconfirmation');
  });

  it('uses the positive badge tone for confirmed registration status', () => {
    const confirmed = { registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE' } as any;
    expect(fixture.componentInstance.participantRegistrationStatusTone(confirmed)).toBe('success');
  });

  it('uses the warning badge tone for pending reconfirmation', () => {
    const pending = { registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'NATIVE' } as any;
    expect(fixture.componentInstance.participantRegistrationStatusTone(pending)).toBe('warning');
  });

  it('disables participant addition when the backend summary reports no remaining capacity', () => {
    const component = fixture.componentInstance;
    component.response.set({ count: 1, next: null, previous: null, results: [], summary: { total_going: 1, occupied_capacity: 1, capacity: 1, remaining_capacity: 0, pending_reconfirmations: 0 } });
    expect(component.eventFullyBooked()).toBe(true);
    component.response.update(value => value ? { ...value, summary: { ...value.summary, remaining_capacity: 1 } } : value);
    expect(component.eventFullyBooked()).toBe(false);
  });

  it('rejects a capacity below authoritative occupied capacity before saving', () => {
    const component = fixture.componentInstance;
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 2, occupied_capacity: 3, capacity: 3, remaining_capacity: 0, pending_reconfirmations: 1 } });
    component.capacityMode.set('LIMITED');
    component.setCapacityValue('2');

    expect(component.capacityValidationMessage()).toBe('Capacity cannot be lower than the 3 currently occupied places.');
    expect(component.capacityControl.errors?.['settings']).toBe('Capacity cannot be lower than the 3 currently occupied places.');
    expect(component.settingsDraftDirty()).toBe(false);
  });

  it('allows capacity equal to occupied capacity and unlimited capacity', () => {
    const component = fixture.componentInstance;
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 2, occupied_capacity: 3, capacity: 3, remaining_capacity: 0, pending_reconfirmations: 1 } });
    component.capacityMode.set('LIMITED');
    component.setCapacityValue('3');
    expect(component.capacityValidationMessage()).toBeNull();
    component.setCapacityMode('UNLIMITED');
    expect(component.capacityValidationMessage()).toBeNull();
  });

  it('clears stale capacity form errors when capacity becomes valid or Unlimited', () => {
    const component = fixture.componentInstance;
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 2, occupied_capacity: 3, capacity: 3, remaining_capacity: 0, pending_reconfirmations: 1 } });
    component.capacityMode.set('LIMITED');
    component.settingsDraftError.set('Capacity cannot be lower than the 3 currently occupied places.');
    component.setCapacityValue('5');
    expect(component.capacityValidationMessage()).toBeNull();
    expect(component.settingsDraftError()).toBeNull();
    expect(component.settingsDraftDirty()).toBe(true);
    component.setCapacityValue('2');
    expect(component.capacityValidationMessage()).toContain('3 currently occupied places');
    expect(component.settingsDraftDirty()).toBe(false);
    component.setCapacityMode('UNLIMITED');
    expect(component.capacityValidationMessage()).toBeNull();
    expect(component.settingsDraftError()).toBeNull();
    expect(component.settingsDraftDirty()).toBe(true);
  });

  it('hides lifecycle actions for cancelled Events', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { status: 'CANCELLED' } as any);
    const pending = { registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'NATIVE' } as any;
    expect(component.eventCancelled()).toBe(true);
    expect(component.canCancel(pending)).toBe(false);
    expect(component.canRejoin({ ...pending, registration_lifecycle: 'CANCELLED' })).toBe(false);
    expect(component.canOverride()).toBe(false);
  });

  it('hides cancellation and reconfirmation for expired registrations', () => {
    const component = fixture.componentInstance;
    const expired = { registration_lifecycle: 'EXPIRED', registration_method: 'NATIVE' } as any;
    expect(component.canCancel(expired)).toBe(false);
    expect(component.canReconfirm(expired)).toBe(false);
  });

  it('uses backend staff-reconfirmation eligibility for Community participants', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    const pending = { registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'STAFF', action_eligibility: { staff_reconfirmation: { allowed: false, message: 'This participant must reconfirm through Community.' } } } as any;
    expect(component.canReconfirm(pending)).toBe(false);
    expect(component.reconfirmationAvailabilityMessage(pending)).toBe('This participant must reconfirm through Community.');
    expect(component.canReconfirm({ ...pending, registration_method: 'NATIVE', action_eligibility: { staff_reconfirmation: { allowed: true, message: null } } })).toBe(true);
  });

  it('distinguishes ordinary cancellation from an explicit deadline override', () => {
    const component = fixture.componentInstance;
    const row = { registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE', action_eligibility: { cancellation: { ordinary_allowed: false, override_available: true, message: 'The cancellation deadline has passed. An authorized administrative override is required.' } } } as any;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(false);
    expect(component.canCancel(row)).toBe(false);
    expect(component.canCancelOverride(row)).toBe(false);
    component.cancel(row);
    expect(component.participationDialog()).toBeNull();
  });

  it('allows a Manager to rejoin a cancelled participant from backend eligibility', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockImplementation((capability: string) => capability === 'EVENTS_PARTICIPATION_MANAGE');
    const row = {
      registration_lifecycle: 'CANCELLED',
      registration_method: 'STAFF',
      action_eligibility: { rejoin: { allowed: true, message: null } },
    } as any;
    expect(component.canRejoin(row)).toBe(true);
  });

  it('preserves independent Community and cancellation guidance', () => {
    const component = fixture.componentInstance;
    const row = {
      registration_lifecycle: 'PENDING_RECONFIRMATION',
      registration_method: 'NATIVE',
      action_eligibility: {
        staff_reconfirmation: { allowed: false, message: 'This participant must reconfirm through Community.' },
        cancellation: { ordinary_allowed: false, override_available: true, message: 'The cancellation deadline has passed. An authorized administrative override is required.' },
      },
    } as any;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    expect(component.participationAvailabilityMessages(row)).toEqual([
      'This participant must reconfirm through Community.',
      'The cancellation deadline has passed. An authorized administrative override is required.',
    ]);
    expect(component.reconfirmationAvailabilityMessage(row)).toContain('This participant must reconfirm through Community.');
    expect(component.reconfirmationAvailabilityMessage(row)).toContain('The cancellation deadline has passed.');
  });

  it('does not expose deferred cancellation deadline overrides', () => {
    const component = fixture.componentInstance;
    const row = { id: 41, person: { id: 8, first_name: 'Helen', last_name: 'Amoako' }, registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE' } as any;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(false);
    component.beginParticipationAction(row, 'override-cancel');
    expect(component.participationDialog()).toBeNull();
  });

  it('refreshes participant data when the parent Event lifecycle changes', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 2, capacity: 2, remaining_capacity: 0, pending_reconfirmations: 2 } });
    fixture.componentRef.setInput('event', { id: 29, status: 'SCHEDULED', is_archived: false, start_at: '2026-12-20T18:00:00Z' } as any);
    component.load();
    vi.spyOn(component, 'load');
    vi.spyOn(component, 'loadConfig');

    fixture.componentRef.setInput('event', { id: 29, status: 'CANCELLED', is_archived: false, start_at: '2026-12-20T18:00:00Z' } as any);
    fixture.detectChanges();

    expect(component.load).toHaveBeenCalled();
    expect(component.loadConfig).toHaveBeenCalled();
  });

  it('does not reload when only the participant response object changes', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    fixture.componentRef.setInput('event', { id: 29, status: 'SCHEDULED', is_archived: false, start_at: '2026-12-20T18:00:00Z' } as any);
    component.load();
    const load = vi.spyOn(component, 'load');
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: null, remaining_capacity: null, pending_reconfirmations: 0 } });
    fixture.detectChanges();

    expect(load).not.toHaveBeenCalled();
  });

  it('distinguishes an invalidated historical ticket from a participant with no ticket', () => {
    const component = fixture.componentInstance;
    const previouslyTicketed = { ticket: null, ticket_history: [{ public_id: 'ticket-old' }] } as any;
    const neverTicketed = { ticket: null, ticket_history: [] } as any;

    expect(component.ticketLabel(previouslyTicketed)).toBe('Invalidated');
    expect(component.ticketTone(previouslyTicketed)).toBe('error');
    expect(component.ticketLabel(neverTicketed)).toBe('No ticket');
    expect(component.ticketTone(neverTicketed)).toBe('muted');
  });

  it('resets participant filters and pagination together', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component, 'load');
    component.query.set('Helen');
    component.lifecycleFilter.set('CONFIRMED');
    component.sourceFilter.set('STAFF');
    component.ticketFilter.set('VALID');
    component.page.set(3);
    component.resetParticipantFilters();
    expect(component.query()).toBe('');
    expect(component.lifecycleFilter()).toBe('');
    expect(component.sourceFilter()).toBe('');
    expect(component.ticketFilter()).toBe('');
    expect(component.page()).toBe(1);
    expect(component.load).toHaveBeenCalled();
  });

  it('renders a shared filtered-empty state with a clear-filters action', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.query.set('Restricted');
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: 10, remaining_capacity: 10, pending_reconfirmations: 0 } });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No matching participants');
    expect(fixture.nativeElement.textContent).toContain('Try a different search term or clear your filters.');
    const clearButton = Array.from(fixture.nativeElement.querySelectorAll('button')).find((button: any) => button.textContent.trim() === 'Clear filters') as HTMLButtonElement;
    expect(clearButton).toBeTruthy();
    clearButton.click();
    expect(component.query()).toBe('');
  });

  it('distinguishes an Event with no participants from filtered empty results', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: 10, remaining_capacity: 10, pending_reconfirmations: 0 } });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No participants yet');
    expect(fixture.nativeElement.textContent).not.toContain('No matching participants');
  });

  it('keeps the filter toolbar and result metadata before the empty results state', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.query.set('missing');
    component.response.set({
      count: 0,
      next: null,
      previous: null,
      results: [],
      summary: { total_going: 0, occupied_capacity: 0, capacity: 10, remaining_capacity: 10, pending_reconfirmations: 0 },
    });
    fixture.detectChanges();

    const toolbar = fixture.nativeElement.querySelector('.participant-filter-bar') as HTMLElement;
    const metadata = fixture.nativeElement.querySelector('.participant-results-meta') as HTMLElement;
    const emptyState = fixture.nativeElement.querySelector('.participant-empty-state') as HTMLElement;

    expect(toolbar).toBeTruthy();
    expect(metadata).toBeTruthy();
    expect(emptyState).toBeTruthy();
    expect(toolbar.compareDocumentPosition(emptyState) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(metadata.compareDocumentPosition(emptyState) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses the shared initials fallback for participant avatars', () => {
    expect(fixture.componentInstance.personInitials({ first_name: 'Helen', last_name: 'Amoako' })).toBe('HA');
    expect(fixture.componentInstance.personInitials({ first_name: '', last_name: '' })).toBe('?');
  });

  it('shows the historical participation note only when the result contains historical records', () => {
    const native = { registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE' } as any;
    const historical = { registration_lifecycle: null, registration_method: null } as any;
    expect(fixture.componentInstance.hasHistoricalParticipation({ results: [native] } as any)).toBe(false);
    expect(fixture.componentInstance.hasHistoricalParticipation({ results: [historical] } as any)).toBe(true);
  });

  it('renders readable separators in Person search results', () => {
    const component = fixture.componentInstance;
    component.addDrawerOpen.set(true);
    component.personResults.set([{ id: 13, first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('helen@example.test · Active Member · Community access');
    expect(fixture.nativeElement.textContent).not.toContain('Â·');
  });

  it('shows a distinct zero-result state after a successful Person search', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(service, 'searchRegistrationPeople').mockReturnValue(of({ results: [] } as any));
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);

    component.addDrawerOpen.set(true);
    component.searchPeople('Nobody');
    fixture.detectChanges();

    expect(component.personSearchLoading()).toBe(false);
    expect(component.personSearchError()).toBeNull();
    expect(component.personSearchCompleted()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('No matching people found');
    expect(fixture.nativeElement.textContent).toContain('Try another name or email address, or create a new Contact.');
    expect(fixture.nativeElement.textContent).toContain('Create Contact');
  });

  it('keeps the zero-result state separate from a search failure', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(service, 'searchRegistrationPeople').mockReturnValue(throwError(() => new Error('search failed')));

    component.addDrawerOpen.set(true);
    component.searchPeople('Nobody');
    fixture.detectChanges();

    expect(component.personSearchCompleted()).toBe(true);
    expect(component.personSearchError()).toBe('People could not be searched right now. Please try again.');
    expect(fixture.nativeElement.textContent).not.toContain('No matching people found');
  });

  it('resets the participant page when the page size changes and calculates total pages', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component, 'load');
    component.page.set(3);
    component.response.set({ count: 51, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: null, remaining_capacity: null, pending_reconfirmations: 0 } });
    component.updatePageSize('50');
    expect(component.pageSize()).toBe(50);
    expect(component.page()).toBe(1);
    expect(component.totalPages()).toBe(2);
    expect(component.load).toHaveBeenCalled();
  });

  it('defaults the Participants request and selector to 25 while preserving available options', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const participants = vi.spyOn(service, 'participants').mockReturnValue(of({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: null, remaining_capacity: null, pending_reconfirmations: 0 } } as any));

    expect(component.pageSize()).toBe(25);
    expect(component.pageSizes).toEqual([10, 25, 50]);
    component.load();

    expect(participants).toHaveBeenCalledWith(7, expect.objectContaining({ page: 1, page_size: 25 }));
  });

  it('keeps the rendered page-size selector synchronized with the initial request size', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: null, remaining_capacity: null, pending_reconfirmations: 0 } } as any);
    fixture.detectChanges();

    const pageSizeSelect = fixture.nativeElement.querySelector('.participant-page-size select') as HTMLSelectElement;
    expect(pageSizeSelect).toBeTruthy();
    expect(pageSizeSelect.value).toBe('25');
    expect((pageSizeSelect.querySelector('option[value="25"]') as HTMLOptionElement).selected).toBe(true);
  });

  it('ignores unsupported page-size values instead of falling back to a different option', () => {
    const component = fixture.componentInstance;
    component.pageSize.set(50);
    vi.spyOn(component, 'load');

    component.updatePageSize('10');
    expect(component.pageSize()).toBe(10);
    component.updatePageSize('999');
    expect(component.pageSize()).toBe(10);
    expect(component.load).toHaveBeenCalledTimes(1);
  });

  it('preserves a selected page size when filters trigger a reload', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component, 'load');
    component.pageSize.set(50);

    component.updateParticipantFilter('lifecycleFilter', 'CONFIRMED');

    expect(component.pageSize()).toBe(50);
    expect(component.load).toHaveBeenCalled();
  });

  it('preserves a selected page size when an Event lifecycle refresh is triggered', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.pageSize.set(50);
    fixture.componentRef.setInput('event', { id: 29, status: 'SCHEDULED', is_archived: false, start_at: '2026-12-20T18:00:00Z' } as any);
    component.load();
    const load = vi.spyOn(component, 'load');

    fixture.componentRef.setInput('event', { id: 29, status: 'CANCELLED', is_archived: false, start_at: '2026-12-20T18:00:00Z' } as any);
    fixture.detectChanges();

    expect(component.pageSize()).toBe(50);
    expect(load).toHaveBeenCalled();
  });

  it('explains historical Event registration availability without technical language', () => {
    fixture.componentRef.setInput('event', { id: 7, public_id: 'evt-7', name: 'Past Event', short_description: '', description_html: '', start_at: '2020-01-01T10:00:00Z', end_at: null, timezone: 'UTC', format: 'ONLINE', visibility: 'PUBLIC', status: 'COMPLETED', publication_status: 'PUBLISHED', is_archived: false, venue: null, tag_names: [] });
    fixture.componentInstance.config.set(null);
    fixture.componentInstance.configLoading.set(false);
    expect(fixture.componentInstance.nativeRegistrationUnavailableReason()).toContain('no longer scheduled');
    expect(fixture.componentInstance.nativeRegistrationUnavailableReason()).not.toContain('backend-authoritative');
  });

  it('presents registration availability with shared badge tones', () => {
    fixture.componentRef.setInput('event', { id: 7, public_id: 'evt-7', name: 'Upcoming Event', short_description: '', description_html: '', start_at: '2099-01-01T10:00:00Z', end_at: null, timezone: 'UTC', format: 'ONLINE', visibility: 'PUBLIC', status: 'SCHEDULED', publication_status: 'PUBLISHED', is_archived: false, venue: null, tag_names: [] });
    fixture.componentInstance.configLoading.set(false);
    fixture.componentInstance.config.set({ registration_method: 'NATIVE', registration_open_at: '2098-01-01T10:00:00Z', registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 1 } as any);
    expect(fixture.componentInstance.registrationStatusLabel()).toBe('Not open');
    expect(fixture.componentInstance.registrationStatusTone()).toBe('neutral');
    fixture.componentInstance.config.update(value => value ? { ...value, is_paused: true } : value);
    expect(fixture.componentInstance.registrationStatusLabel()).toBe('Paused');
    expect(fixture.componentInstance.registrationStatusTone()).toBe('warning');
  });

  it('opens registration after publication when the opening date is blank', () => {
    fixture.componentRef.setInput('event', { id: 7, public_id: 'evt-7', name: 'Published Event', short_description: '', description_html: '', start_at: '2099-01-01T10:00:00Z', end_at: null, timezone: 'UTC', format: 'ONLINE', visibility: 'PUBLIC', status: 'SCHEDULED', publication_status: 'PUBLISHED', is_archived: false, venue: null, tag_names: [] });
    fixture.componentInstance.configLoading.set(false);
    fixture.componentInstance.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 1 } as any);
    expect(fixture.componentInstance.nativeRegistrationAvailable()).toBe(true);
    expect(fixture.componentInstance.registrationStatusLabel()).toBe('Open');
  });

  it('blocks a Contact without email when the Event requires usable contact details', () => {
    fixture.componentInstance.config.set({ eligibility_policy: { require_usable_email: false }, registration_method: 'NATIVE' } as any);
    const person = { id: 4, first_name: 'No', last_name: 'Email', primary_email: null, mobile: '', location: '', age_range: '', gender: '', archived_at: null, created_at: '', updated_at: '', relationship: 'CONTACT', community_account_status: 'NOT_SET_UP', job_title: null } as any;
    expect(fixture.componentInstance.personEligibilityReason(person)).toContain('usable email');
    expect(fixture.componentInstance.canSelectPerson(person)).toBe(false);
  });

  it('presents individual eligibility restrictions for the selected Person', () => {
    const component = fixture.componentInstance;
    component.config.set({ eligibility_policy: { require_active_membership: true, require_community_access: true }, registration_method: 'NATIVE' } as any);
    const person = { id: 4, first_name: 'No', last_name: 'Access', primary_email: 'no@example.test', relationship: 'CONTACT', community_account_status: 'NOT_SET_UP' } as any;

    expect(component.personEligibilityReasons(person)).toEqual(['Active membership required.', 'Community access required.']);
    expect(component.personEligibilityReason(person)).toContain('active membership required and community access required');
  });

  it('uses the authoritative confirmed-registration projection to block duplicate selection', () => {
    const component = fixture.componentInstance;
    const person = { id: 29, first_name: 'Kwame', last_name: 'Agyeman', primary_email: 'kwame@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE', registration_eligibility: { allowed: false, lifecycle: 'CONFIRMED', message: 'Already registered. This person already has a confirmed registration for this Event.' } } as any;

    expect(component.personEligibilityReason(person)).toBe('Already registered. This person already has a confirmed registration for this Event.');
    expect(component.canSelectPerson(person)).toBe(false);
    component.selectedPerson.set(person);
    expect(component.personEligibilityHeading(person)).toBe('Already registered');
  });

  it('guides pending participants to reconfirmation instead of duplicate registration', () => {
    const component = fixture.componentInstance;
    const person = { id: 29, first_name: 'Pending', last_name: 'Participant', primary_email: 'pending@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE', registration_eligibility: { allowed: false, lifecycle: 'PENDING_RECONFIRMATION', message: 'This person has a pending reconfirmation. Use the existing reconfirmation workflow.' } } as any;

    expect(component.personEligibilityReason(person)).toBe('This person has a pending reconfirmation. Use the existing reconfirmation workflow.');
    expect(component.canSelectPerson(person)).toBe(false);
    expect(component.personEligibilityHeading(person)).toBe('Reconfirmation required');
  });

  it('uses concise registration restriction messages in search results', () => {
    const component = fixture.componentInstance;
    const confirmed = { registration_eligibility: { allowed: false, lifecycle: 'CONFIRMED', message: 'Already registered. This person already has a confirmed registration for this Event.' } } as any;
    const pending = { registration_eligibility: { allowed: false, lifecycle: 'PENDING_RECONFIRMATION', message: 'This person has a pending reconfirmation. Use the existing reconfirmation workflow.' } } as any;

    expect(component.personRegistrationRestrictionLines(confirmed)).toEqual(['Already registered for this Event.']);
    expect(component.personRegistrationRestrictionLines(pending)).toEqual(['Pending reconfirmation.', 'Manage the existing registration from the Participants list.']);
  });

  it('keeps classification and Community account information distinct', () => {
    const component = fixture.componentInstance;
    expect(component.personAccountLabel({ community_account_status: 'ACTIVE' } as any)).toBe('Community access');
    expect(component.personAccountLabel({ community_account_status: 'NOT_SET_UP' } as any)).toBe('No Community access');
  });

  it('clears the selected Person without changing the Event registration context', () => {
    const component = fixture.componentInstance;
    component.personQuery.set('Helen');
    component.selectedPerson.set({ id: 4, first_name: 'Helen', last_name: 'Amoako' } as any);
    vi.spyOn(component, 'searchPeople');

    component.clearSelectedPerson();

    expect(component.selectedPerson()).toBeNull();
    expect(component.searchPeople).toHaveBeenCalledWith('Helen');
  });

  it('collapses the Person search and renders the selected Person card', () => {
    const component = fixture.componentInstance;
    component.active.set(true);
    component.addDrawerOpen.set(true);
    component.personResults.set([{ id: 4, first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any]);
    component.selectedPerson.set({ id: 4, first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.participant-registration-form-card')).not.toBeNull();
    expect(getComputedStyle(fixture.nativeElement.querySelector('.participant-person-search')).display).toBe('none');
    expect(getComputedStyle(fixture.nativeElement.querySelector('.person-results')).display).toBe('none');
    expect(fixture.nativeElement.querySelector('.crm-selected-resource-card')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.crm-selected-resource-card strong')?.textContent).toContain('Helen Amoako');
    expect(fixture.nativeElement.querySelector('.crm-selected-resource-card__indicator')?.textContent).toContain('✓');
    expect(fixture.nativeElement.querySelector('.selected-person-change')?.textContent).toContain('Change');
  });

  it('resets transient search state when the Add Participant drawer opens', () => {
    const component = fixture.componentInstance;
    component.personQuery.set('Helen');
    component.personResults.set([{ id: 4, first_name: 'Helen', last_name: 'Amoah' } as any]);
    component.selectedPerson.set({ id: 4, first_name: 'Helen', last_name: 'Amoah' } as any);

    component.openAddDrawer();

    expect(component.personQuery()).toBe('');
    expect(component.personResults()).toEqual([]);
    expect(component.personSearchCompleted()).toBe(false);
    expect(component.selectedPerson()).toBeNull();
  });

  it('keeps a newly created Contact selected without registering it automatically', () => {
    const person = { id: 9, first_name: 'New', last_name: 'Contact', primary_email: 'new@example.test', mobile: '', location: '', age_range: '', gender: '', archived_at: null, created_at: '', updated_at: '' } as any;
    fixture.componentInstance.contactCreated(person);
    expect(fixture.componentInstance.selectedPerson()?.id).toBe(9);
    expect(fixture.componentInstance.contactDrawerOpen()).toBe(false);
  });

  it('refreshes the created Contact projection without registering or navigating away', () => {
    const person = { id: 9, first_name: 'New', last_name: 'Contact', primary_email: 'new@example.test', mobile: '', location: '', age_range: '', gender: '', archived_at: null, created_at: '', updated_at: '' } as any;
    const service = TestBed.inject(EventsService);
    const search = vi.spyOn(service, 'searchRegistrationPeople').mockReturnValue(of({ count: 1, next: null, previous: null, results: [{ ...person, relationship: 'CONTACT', community_account_status: 'NOT_SET_UP', job_title: null }] } as any));

    fixture.componentInstance.contactCreated(person);

    expect(search).toHaveBeenCalledWith(7, 'new@example.test');
    expect(fixture.componentInstance.selectedPerson()?.id).toBe(9);
    expect(fixture.componentInstance.addBusy()).toBe(false);
  });

  it('selects an existing Person from the contextual duplicate flow and refreshes eligibility', () => {
    const person = { id: 4, first_name: 'Existing', last_name: 'Person', primary_email: 'existing@example.test', mobile: '', location: '', age_range: '', gender: '', archived_at: null, created_at: '', updated_at: '' } as any;
    vi.spyOn(TestBed.inject(PeopleService), 'getPerson').mockReturnValue(of(person));
    const search = vi.spyOn(TestBed.inject(EventsService), 'searchRegistrationPeople').mockReturnValue(of({ count: 1, next: null, previous: null, results: [{ ...person, relationship: 'CONTACT', community_account_status: 'NOT_SET_UP', job_title: null }] } as any));

    fixture.componentInstance.existingPersonSelected(4);

    expect(search).toHaveBeenCalledWith(7, 'existing@example.test');
    expect(fixture.componentInstance.selectedPerson()?.id).toBe(4);
    expect(fixture.componentInstance.contactDrawerOpen()).toBe(false);
  });

  it('does not treat restricted email information as a missing email', () => {
    const person = { id: 13, first_name: 'Helen', last_name: 'Amoako', primary_email: null, privacy: { contact_restricted: true, demographic_restricted: false }, relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any;
    expect(fixture.componentInstance.personEmailLabel(person)).toBe('Email details restricted');
    expect(fixture.componentInstance.personEligibilityReason(person)).toBeNull();
  });

  it('uses the shared field-error state for an empty registration justification', () => {
    fixture.componentInstance.selectedPerson.set({ id: 13, first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any);
    fixture.componentInstance.addParticipant();
    expect(fixture.componentInstance.addJustificationControl.touched).toBe(true);
    expect(fixture.componentInstance.addJustificationControl.hasError('required')).toBe(true);
  });

  it('renders operation registration errors as an accessible alert with a clear heading', () => {
    fixture.componentInstance.active.set(true);
    fixture.componentInstance.addDrawerOpen.set(true);
    fixture.componentInstance.addError.set('This event is fully booked.');
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('.crm-error--operation[role="alert"]');
    expect(alert?.querySelector('h3')?.textContent).toContain('Registration unsuccessful');
    expect(alert?.querySelector('p')?.textContent).toContain('This event is fully booked.');
    expect(alert?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('uses the approved friendly fallback for an unexpected registration failure', () => {
    const component = fixture.componentInstance;
    component.config.set({ registration_method: 'NATIVE', eligibility_policy: {}, capacity: null, is_paused: false } as any);
    component.selectedPerson.set({ id: 13, first_name: 'Helen', last_name: 'Amoako', primary_email: 'helen@example.test', relationship: 'ACTIVE_MEMBER', community_account_status: 'ACTIVE' } as any);
    component.setAddJustification('Staff registration');
    vi.spyOn((component as any).service, 'addStaffParticipant').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));

    component.addParticipant();

    expect(component.addError()).toBe("We couldn't register this participant. Please try again. If the problem continues, contact support.");
  });

  it('shows the backend rate-limit message when ticket resend is rejected', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    const toast = TestBed.inject(ToastService);
    vi.spyOn(service, 'participationAction').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { notification: ['Ticket resend is temporarily rate limited.'] } })));
    const toastError = vi.spyOn(toast, 'error');

    component.resend({ id: 26 } as EventParticipationRecord);

    expect(toastError).toHaveBeenCalledWith('Ticket resend could not be queued.', 'Ticket resend is temporarily rate limited.');
    expect(component.busyId()).toBeNull();
  });

  it('rejects incomplete registration date and time pairs before saving', () => {
    fixture.componentInstance.openingDate.setValue('2099-01-01');
    fixture.componentInstance.openingTime.set('');
    expect(fixture.componentInstance.validateSettingsDraft(null, null, null)).toContain('opening');
    expect(fixture.componentInstance.openingDate.hasError('settings')).toBe(true);
    expect(fixture.componentInstance.openingDate.touched).toBe(true);
  });

  it('re-evaluates every date and time pair when either field changes', () => {
    const component = fixture.componentInstance;
    const pairs = [
      { date: component.openingDate, time: component.openingTimeControl, field: 'opening' as const },
      { date: component.closingDate, time: component.closingTimeControl, field: 'closing' as const },
      { date: component.cancellationDate, time: component.cancellationTimeControl, field: 'cancellation' as const },
    ];

    for (const pair of pairs) {
      pair.date.setValue('2099-01-01');
      expect(pair.date.hasError('settings')).toBe(true);
      expect(pair.time.hasError('settings')).toBe(true);
      component.setSettingTime(pair.field, '10:00');
      expect(pair.date.hasError('settings')).toBe(false);
      expect(pair.time.hasError('settings')).toBe(false);
      pair.date.setValue('');
      expect(pair.time.hasError('settings')).toBe(true);
      component.setSettingTime(pair.field, '');
      expect(pair.date.hasError('settings')).toBe(false);
      expect(pair.time.hasError('settings')).toBe(false);
    }
  });

  it('uses singular and plural wording for the minimum permitted capacity', () => {
    const component = fixture.componentInstance;
    component.response.set({ count: 0, next: null, previous: null, results: [], summary: { total_going: 0, occupied_capacity: 0, capacity: 1, remaining_capacity: 1, pending_reconfirmations: 0 } });
    expect(component.minimumPermittedCapacityLabel()).toBe('1 place');
    component.response.update(value => value ? { ...value, summary: { ...value.summary, occupied_capacity: 2 } } : value);
    expect(component.minimumPermittedCapacityLabel()).toBe('2 places');
  });

  it('requires a positive capacity when Limited is selected', () => {
    fixture.componentInstance.capacityMode.set('LIMITED');
    fixture.componentInstance.capacityValue.set(null);
    expect(fixture.componentInstance.validateSettingsDraft(null, null, null)).toContain('capacity');
  });

  it('keeps registration window defaults explicit in the drawer copy', () => {
    fixture.componentInstance.active.set(true);
    fixture.componentInstance.configLoading.set(false);
    fixture.componentInstance.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 1 });
    fixture.componentInstance.openSettingsDrawer();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent || '';
    expect(text).toContain('Registration window');
    expect(text).toContain('Registration opens');
    expect(text).toContain('Registration closes');
    expect(text).toContain('Cancellation deadline');
    expect(text).toContain('Registration eligibility');
    expect(text).toContain('Require an email address');
    expect(text).toContain('Eligibility changes affecting existing registrations require confirmation.');
    expect(text).not.toContain('confirmation cancels them, revokes their current tickets and queues cancellation notifications.');
    expect(text).not.toContain('Existing registrations are preserved when eligibility settings change.');
    expect(text).toContain('Temporarily stop new registrations without affecting existing participants.');
    expect(text).toContain('If left blank, registration opens when the event is published and otherwise eligible.');
    expect(text).toContain('If left blank, registration closes when the event starts.');
    expect(text).toContain('If left blank, participants may cancel until the event starts, subject to other cancellation restrictions.');
    expect(text).not.toContain('Opens — date');
    expect(text).not.toContain('Cancellation deadline — time');
  });

  it('uses the draft switch state for pausing registration', () => {
    fixture.componentInstance.pausedDraft.set(false);
    fixture.componentInstance.settingsDraftDirty.set(false);
    fixture.componentInstance.setPaused(true);
    expect(fixture.componentInstance.pausedDraft()).toBe(true);
    expect(fixture.componentInstance.settingsDraftDirty()).toBe(true);
  });

  it('makes cancelled Event registration settings read-only and replaces the footer action with Close', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { id: 7, status: 'CANCELLED', is_archived: false } as any);
    component.configLoading.set(false);
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 1 } as any);
    component.settingsDrawerOpen.set(true);
    fixture.detectChanges();

    expect(component.settingsReadOnly()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Registration settings are read-only because this event has been cancelled. Reinstate the event to make changes.');
    expect(fixture.nativeElement.textContent).toContain('Close');
    expect(fixture.nativeElement.textContent).not.toContain('Save Changes');
  });

  it('uses context-sensitive Participation Settings drawer descriptions', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    expect(component.registrationSettingsDescription()).toBe('Configure registration and attendee discovery.');
    fixture.componentRef.setInput('event', { id: 7, status: 'CANCELLED' } as any);
    expect(component.registrationSettingsDescription()).toBe('View participation settings.');
  });

  it('uses human-readable configuration override titles and messages', () => {
    const component = fixture.componentInstance;
    component.overrideDialog.set({ field: 'registration_open_at', currentValue: null });

    expect(component.overrideDialogTitle()).toBe('Override registration opening date?');
    expect(component.overrideDialogMessage()).toContain('when registration opens');
    expect(component.overrideDialogContext()).toEqual([
      { label: 'Event', value: 'Event 7' },
      { label: 'Current value', value: 'Effective default: when the Event is published and otherwise eligible' },
      { label: 'Event timezone', value: 'UTC' },
    ]);

    component.overrideDialog.set({ field: 'is_paused', currentValue: true });
    expect(component.overrideDialogTitle()).toBe('Override registration pause?');
    expect(component.overrideDialogContext()[1].value).toBe('Registration paused');
  });

  it('formats configuration override values in the Event timezone without seconds', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London' } as any);
    component.overrideDialog.set({ field: 'cancellation_deadline', currentValue: '2026-12-12T12:00:45Z' });

    expect(component.overrideDialogContext()[1].value).toBe('12 Dec 2026, 12:00 pm');
  });

  it('disables unchanged configuration overrides and rejects punctuation-only reasons', () => {
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { id: 7, timezone: 'UTC' } as any);
    component.overrideDialog.set({ field: 'registration_open_at', currentValue: '2026-12-12T12:00:00Z' });
    component.dialogDate.set('2026-12-12');
    component.dialogTime.set('12:00');
    component.dialogReason.set('.');

    expect(component.overrideValueUnchanged()).toBe(true);
    expect(component.overrideJustificationIsValid()).toBe(false);
    component.setOverrideReason('.');
    expect(component.dialogError()).toBe('A reason must include at least one letter or number.');
  });

  it('closes and refreshes after the registration update is confirmed', () => {
    const component = fixture.componentInstance;
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 4 });
    component.settingsDrawerOpen.set(true);
    component.settingsDraftDirty.set(true);
    const service = (component as any).service;
    vi.spyOn(service, 'updateRegistration').mockReturnValue(of({ event_id: 7, config: { registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 5 } }));
    vi.spyOn(component, 'load');
    vi.spyOn(component, 'loadConfig');
    component.saveConfig({}, true);
    expect(component.settingsDrawerOpen()).toBe(false);
    expect(component.settingsDraftDirty()).toBe(false);
    expect(component.load).toHaveBeenCalled();
    expect(component.loadConfig).toHaveBeenCalled();
  });

  it('explicitly cancels the settings draft without opening discard confirmation or calling the API', () => {
    const component = fixture.componentInstance;
    const settings = { registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: { require_active_membership: false }, revision: 4 } as any;
    component.config.set(settings);
    component.openSettingsDrawer();
    component.setEligibility('require_active_membership', true);
    const service = (component as any).service;
    const update = vi.spyOn(service, 'updateRegistration');

    component.cancelSettingsDrawer();

    expect(component.settingsDrawerOpen()).toBe(false);
    expect(component.settingsDraftDirty()).toBe(false);
    expect(component.eligibilityDraft()['require_active_membership']).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it('discards the settings draft when the drawer discard event closes it', () => {
    const component = fixture.componentInstance;
    const settings = { registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: { require_active_membership: false }, revision: 4 } as any;
    component.config.set(settings);
    component.openSettingsDrawer();
    component.setEligibility('require_active_membership', true);

    component.closeSettingsDrawer();

    expect(component.settingsDrawerOpen()).toBe(false);
    expect(component.settingsDraftDirty()).toBe(false);
    expect(component.eligibilityDraft()['require_active_membership']).toBe(false);
  });

  it('keeps attendee discovery as an independent draft in the shared settings form', () => {
    const component = fixture.componentInstance;
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: {}, revision: 4 } as any);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: true, revision: 2, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(false);
    expect(component.attendeeDiscoveryDirty()).toBe(true);
    expect(component.participationSettingsDirty()).toBe(true);
  });

  it('saves changed registration and attendee discovery settings independently', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.settingsDrawerOpen.set(true);
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: {}, revision: 4 } as any);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: false, revision: 3, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(true);
    component.settingsDraftDirty.set(true);
    const registrationUpdate = vi.spyOn(service, 'updateRegistration').mockReturnValue(of({ event_id: 7, config: { registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: 10, is_paused: false, eligibility_policy: {}, revision: 5 } }));
    const discoveryUpdate = vi.spyOn(service, 'updateAttendeeDiscovery').mockReturnValue(of({ event_id: 7, is_enabled: true, revision: 4, updated_at: '2026-12-16T12:01:00Z' }));

    component.saveSettings();

    expect(registrationUpdate).toHaveBeenCalled();
    expect(discoveryUpdate).toHaveBeenCalledWith(7, { is_enabled: true, revision: 3 });
    expect(component.settingsDrawerOpen()).toBe(false);
  });

  it('saves attendee discovery using its own draft and revision', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: false, revision: 3, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(true);
    const update = vi.spyOn(service, 'updateAttendeeDiscovery').mockReturnValue(of({ event_id: 7, is_enabled: true, revision: 4, updated_at: '2026-12-16T12:01:00Z' }));
    component.updateAttendeeDiscovery();
    expect(update).toHaveBeenCalledWith(7, { is_enabled: true, revision: 3 });
  });

  it('does not submit registration when only attendee discovery changed', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.settingsDrawerOpen.set(true);
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 4 } as any);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: false, revision: 3, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(true);
    const registrationUpdate = vi.spyOn(service, 'updateRegistration');
    const discoveryUpdate = vi.spyOn(service, 'updateAttendeeDiscovery').mockReturnValue(of({ event_id: 7, is_enabled: true, revision: 4, updated_at: '2026-12-16T12:01:00Z' }));

    component.saveSettings();

    expect(registrationUpdate).not.toHaveBeenCalled();
    expect(discoveryUpdate).toHaveBeenCalledWith(7, { is_enabled: true, revision: 3 });
  });

  it('keeps the drawer open and preserves discovery draft when the second save fails', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.settingsDrawerOpen.set(true);
    component.config.set({ registration_method: 'NATIVE', registration_open_at: null, registration_close_at: null, cancellation_deadline: null, capacity: null, is_paused: false, eligibility_policy: {}, revision: 4 } as any);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: false, revision: 3, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(true);
    component.capacityMode.set('LIMITED');
    component.capacityValue.set(10);
    vi.spyOn(service, 'updateRegistration').mockReturnValue(of({ event_id: 7, config: { ...component.config()!, capacity: 10, revision: 5 } }));
    vi.spyOn(service, 'updateAttendeeDiscovery').mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { revision: ['The attendee discovery configuration changed.'] } })));

    component.saveSettings();

    expect(component.settingsDrawerOpen()).toBe(true);
    expect(component.settingsDraftDirty()).toBe(false);
    expect(component.attendeeDiscoveryDirty()).toBe(true);
    expect(component.attendeeDiscoveryStale()).toBe(true);
  });

  it('builds contextual participation confirmation dialogs with explicit consequences', () => {
    const component = fixture.componentInstance;
    const item = { id: 41, event_id: 7, person: { first_name: 'Helen', last_name: 'Amoako' }, registration_lifecycle: 'REGISTERED', registration_method: 'NATIVE', ticket: { effective_valid: true } } as any;
    component.participationDialog.set({ item, action: 'cancel' });
    expect(component.participationDialogContext()[0].value).toBe('Helen Amoako');
    expect(component.participationDialogTitle()).toBe('Cancel registration?');
    expect(component.participationDialogMessage()).toContain('ticket will no longer be valid');
    expect(component.participationDialogConfirmLabel()).toBe('Cancel registration');
    expect(component.participationDialogReasonLabel()).toBe('Reason for cancellation');
    expect(component.participationDialogReasonPlaceholder()).toBe('Enter the reason for cancelling this registration.');
    expect(component.participationDialogCancelLabel()).toBe('Keep registration');
    component.participationDialog.set({ item, action: 'replace-ticket' });
    expect(component.participationDialogMessage()).toContain('reserved place will remain unchanged');
    expect(component.participationDialogReasonLabel()).toBe('Reason for replacement');
    expect(component.participationDialogReasonPlaceholder()).toBe('Enter the reason for replacing this ticket.');
    component.participationDialog.set({ item, action: 'reconfirm' });
    expect(component.participationDialogMessage()).toContain('registration timestamp and reserved place will remain unchanged');
    expect(component.participationDialogReasonLabel()).toBe('Reason for reconfirmation');
    expect(component.participationDialogReasonPlaceholder()).toBe('Enter the reason for reconfirming this participation.');
  });

  it('uses the revisioned attendee-discovery API without changing registration state', () => {
    const component = fixture.componentInstance;
    const service = TestBed.inject(EventsService);
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    component.attendeeDiscoveryConfig.set({ event_id: 7, is_enabled: false, revision: 3, updated_at: '2026-12-16T12:00:00Z' });
    component.attendeeDiscoveryDraft.set(true);
    const update = vi.spyOn(service, 'updateAttendeeDiscovery').mockReturnValue(of({ event_id: 7, is_enabled: true, revision: 4, updated_at: '2026-12-16T12:01:00Z' }));
    component.updateAttendeeDiscovery();
    expect(update).toHaveBeenCalledWith(7, { is_enabled: true, revision: 3 });
  });
});
