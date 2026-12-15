import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/http/api-config';
import { vi } from 'vitest';

import { PersonEventsSectionComponent } from './person-events-section.component';

describe('PersonEventsSectionComponent', () => {
  let fixture: ComponentFixture<PersonEventsSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PersonEventsSectionComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }],
    }).compileComponents();
    fixture = TestBed.createComponent(PersonEventsSectionComponent);
    fixture.componentRef.setInput('personId', 4);
    fixture.componentRef.setInput('personName', 'Helen Amoako');
    fixture.detectChanges();
  });

  it('creates without exposing credential material', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('ciphertext');
  });

  it('does not read the required Person input during construction', () => {
    const created = TestBed.createComponent(PersonEventsSectionComponent);
    expect(created.componentInstance).toBeTruthy();
  });

  it('keeps ticket actions lifecycle and capability aware', () => {
    const component = fixture.componentInstance;
    const historical = {
      id: 1,
      event_id: 2,
      status: 'REGISTERED',
      registration_lifecycle: null,
      registration_method: null,
      ticket: null,
    } as any;
    const cancelled = {
      id: 2,
      event_id: 2,
      status: 'CANCELLED',
      registration_lifecycle: 'CANCELLED',
      registration_method: 'NATIVE',
      ticket: null,
    } as any;

    expect(component.canCancel(historical)).toBe(false);
    expect(component.canRejoin(cancelled)).toBe(false);
    expect(component.canViewTicketHistory({ ...historical, ticket_history: [{ public_id: 'ticket-1' }] } as any)).toBe(true);
  });

  it('labels historical tickets as Invalidated and never-issued rows as No ticket', () => {
    const component = fixture.componentInstance;
    const historical = { ticket: null, ticket_history: [{ public_id: 'ticket-1' }] } as any;
    const neverIssued = { ticket: null, ticket_history: [] } as any;

    expect(component.ticketLabel(historical)).toBe('Invalidated');
    expect(component.ticketTone(historical)).toBe('error');
    expect(component.ticketLabel(neverIssued)).toBe('No ticket');
  });

  it('uses Community for native participation while preserving other source labels', () => {
    const component = fixture.componentInstance;
    expect(component.registrationSourceLabel('NATIVE')).toBe('Community');
    expect(component.registrationSourceLabel('STAFF')).toBe('Staff');
    expect(component.registrationSourceLabel('EXTERNAL')).toBe('External');
    expect(component.registrationSourceLabel('EVENTBRITE')).toBe('Eventbrite');
  });

  it('uses the shared confirmation dialog context for Person actions', () => {
    const component = fixture.componentInstance;
    const row = {
      id: 3,
      event_id: 9,
      event: { name: 'Networking Night' },
      registration_lifecycle: 'REGISTERED',
      registration_method: 'NATIVE',
    } as any;

    component.operationDialog.set({ row, action: 'cancel' });
    expect(component.operationContext()[0].value).toBe('Helen Amoako');
    expect(component.operationContext()[1].value).toBe('Networking Night');
    expect(component.operationMessage()).toContain('registration history will be retained');
    expect(component.operationReasonLabel()).toBe('Reason for cancellation');
    expect(component.operationReasonPlaceholder()).toBe('Enter the reason for cancelling this registration.');
    expect(component.operationCancelLabel()).toBe('Keep registration');

    component.operationDialog.set({ row, action: 'replace-ticket' });
    expect(component.operationMessage()).toContain('reserved place will remain unchanged');
    expect(component.operationReasonLabel()).toBe('Reason for replacement');
    expect(component.operationReasonPlaceholder()).toBe('Enter the reason for replacing this ticket.');
  });

  it('uses backend staff-reconfirmation eligibility for Community participants', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    const pending = {
      registration_lifecycle: 'PENDING_RECONFIRMATION',
      registration_method: 'STAFF',
      action_eligibility: {
        staff_reconfirmation: { allowed: false, message: 'This participant must reconfirm through Community.' },
      },
    } as any;

    expect(component.canReconfirm(pending)).toBe(false);
    expect(component.reconfirmationAvailabilityMessage(pending)).toBe('This participant must reconfirm through Community.');
    expect(component.canReconfirm({ ...pending, registration_method: 'NATIVE', action_eligibility: { staff_reconfirmation: { allowed: true, message: null } } })).toBe(true);
  });

  it('renders one Events table for one participation response', () => {
    const component = fixture.componentInstance;
    component.loading.set(false);
    component.rows.set([{
      id: 1,
      event_id: 29,
      event: { id: 29, name: 'Business Showcase', start_at: '2026-12-12T19:00:00Z' },
      person: { id: 4, first_name: 'Sofia', last_name: 'Black', primary_email: null },
      status: 'REGISTERED',
      registration_lifecycle: 'PENDING_RECONFIRMATION',
      registration_method: 'STAFF',
      registration_version: 1,
      reconfirmation_version: 1,
      reconfirmation_deadline: '2026-12-14T19:00:00Z',
      registered_at: '2026-12-01T19:00:00Z',
      ticket: null,
      action_eligibility: {
        staff_reconfirmation: { allowed: false, message: 'This participant must reconfirm through Community.' },
      },
    } as any]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('table').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('This participant must reconfirm through Community.');
  });

  it('gates Event detail links by Events read access', () => {
    const component = fixture.componentInstance;
    const capability = vi.spyOn(component.access, 'hasCapability').mockReturnValue(false);

    expect(component.canViewEventDetails()).toBe(false);
    capability.mockReturnValue(true);
    expect(component.canViewEventDetails()).toBe(true);
  });
});
