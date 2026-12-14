import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/http/api-config';
import { PersonEventsSectionComponent } from './person-events-section.component';
import { vi } from 'vitest';

describe('PersonEventsSectionComponent rejoin eligibility', () => {
  let fixture: ComponentFixture<PersonEventsSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PersonEventsSectionComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }],
    }).compileComponents();
    fixture = TestBed.createComponent(PersonEventsSectionComponent);
    fixture.componentRef.setInput('personId', 55);
    fixture.componentRef.setInput('personName', 'Wliiliam Osei');
    fixture.detectChanges();
  });

  it('allows participation management to rejoin when backend eligibility allows it', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockImplementation((capability: string) => capability === 'EVENTS_PARTICIPATION_MANAGE');
    expect(component.canRejoin({
      event: { status: 'SCHEDULED' },
      registration_lifecycle: 'CANCELLED',
      registration_method: 'STAFF',
      action_eligibility: { rejoin: { allowed: true, message: null } },
    } as any)).toBe(true);
  });

  it('does not infer rejoin eligibility from a redacted email field', () => {
    const component = fixture.componentInstance;
    vi.spyOn(component.access, 'hasCapability').mockReturnValue(true);
    expect(component.canRejoin({
      event: { status: 'SCHEDULED' },
      person: { primary_email: null },
      registration_lifecycle: 'CANCELLED',
      registration_method: 'STAFF',
      action_eligibility: { rejoin: { allowed: true, message: null } },
    } as any)).toBe(true);
  });
});
