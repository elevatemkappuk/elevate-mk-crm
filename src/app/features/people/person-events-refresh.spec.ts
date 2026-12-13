import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { EventsService } from '../../core/events/events.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ToastService } from '../../shared/ui/toast.service';
import { PersonEventsSectionComponent } from './person-events-section.component';

describe('PersonEventsSectionComponent refresh synchronization', () => {
  let fixture: ComponentFixture<PersonEventsSectionComponent>;
  let personParticipations: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    personParticipations = vi.fn(() => of({ results: [] }));
    await TestBed.configureTestingModule({
      imports: [PersonEventsSectionComponent],
      providers: [
        { provide: EventsService, useValue: { personParticipations } },
        { provide: StaffAccessService, useValue: { hasCapability: () => true } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PersonEventsSectionComponent);
    fixture.componentRef.setInput('personId', 4);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('reloads authoritative participation data when the parent refresh token changes', async () => {
    expect(personParticipations).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('refreshToken', 1);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(personParticipations).toHaveBeenCalledTimes(2);
    expect(personParticipations).toHaveBeenLastCalledWith(4);
  });
});
