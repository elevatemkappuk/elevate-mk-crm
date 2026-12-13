import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PersonEventsSectionComponent } from './person-events-section.component';
import { vi } from 'vitest';

describe('PersonEventsSectionComponent cancellation eligibility', () => {
  let fixture: ComponentFixture<PersonEventsSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PersonEventsSectionComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(PersonEventsSectionComponent);
    fixture.componentRef.setInput('personId', 4);
    fixture.detectChanges();
  });

  it('routes an elapsed cancellation deadline to the explicit override dialog', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    const row = {
      id: 1,
      event_id: 29,
      event: { status: 'SCHEDULED' },
      registration_lifecycle: 'CONFIRMED',
      registration_method: 'NATIVE',
      action_eligibility: {
        cancellation: {
          ordinary_allowed: false,
          override_available: true,
          message: 'The cancellation deadline has passed. An authorized administrative override is required.',
        },
      },
    } as any;

    expect(component.canCancel(row)).toBe(true);
    component.justifiedAction(row, 'cancel');
    expect(component.operationDialog()?.action).toBe('override-cancel');
    expect(component.operationTitle()).toBe('Override cancellation deadline?');
    expect(component.operationConfirmLabel()).toBe('Override and cancel registration');
    expect(component.operationCancelLabel()).toBe('Keep registration');
  });

  it('keeps Community and cancellation guidance independent', () => {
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
});
