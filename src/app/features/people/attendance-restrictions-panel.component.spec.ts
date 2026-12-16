import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/http/api-config';
import { AuthService } from '../../core/auth/auth.service';
import { PeopleService } from '../../core/people/people.service';
import { AttendanceRestrictionsPanelComponent } from './attendance-restrictions-panel.component';

describe('AttendanceRestrictionsPanelComponent', () => {
  let fixture: ComponentFixture<AttendanceRestrictionsPanelComponent>;
  let people: PeopleService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttendanceRestrictionsPanelComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: AuthService, useValue: { currentUser: () => ({ staff_roles: ['CRM_ADMIN'] }) } },
      ],
    }).compileComponents();
    people = TestBed.inject(PeopleService);
    vi.spyOn(people, 'getAttendanceRestrictions').mockReturnValue(of({ count: 0, next: null, previous: null, results: [] }));
    fixture = TestBed.createComponent(AttendanceRestrictionsPanelComponent);
    fixture.componentRef.setInput('personId', 12);
    fixture.detectChanges();
  });

  it('keeps global and Event-specific scopes separate in the create request', () => {
    const service = vi.spyOn(people, 'createAttendanceRestriction').mockReturnValue(of({} as any));
    fixture.componentRef.setInput('contextEventId', 44);
    fixture.componentInstance.reason.set('Safeguarding concern');
    fixture.componentInstance.create();
    expect(service).toHaveBeenCalledWith(12, { event_id: 44, reason: 'Safeguarding concern' });
  });

  it('requires a reason before removing an active restriction', () => {
    fixture.componentInstance.requestRemoval({ id: 3, person_id: 12, event_id: null, active: true, reason: 'Reason', imposed_by: null, imposed_at: '', removal_reason: null, removed_by: null, removed_at: null });
    fixture.componentInstance.remove();
    expect(fixture.componentInstance.removal()).not.toBeNull();
  });
});
