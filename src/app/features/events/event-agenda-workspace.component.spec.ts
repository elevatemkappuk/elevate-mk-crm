import '@angular/compiler';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EventsService } from '../../core/events/events.service';
import { EventRecord } from '../../core/events/events.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ToastService } from '../../shared/ui/toast.service';
import { EventAgendaWorkspaceComponent } from './event-agenda-workspace.component';

describe('EventAgendaWorkspaceComponent', () => {
  let fixture: ComponentFixture<EventAgendaWorkspaceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventAgendaWorkspaceComponent],
      providers: [
        { provide: EventsService, useValue: { getAgenda: () => of({ agenda_id: null, event_id: 7, publication_status: 'DRAFT', revision: null, items: [] }) } },
        { provide: SpeakerService, useValue: { listAssignments: () => of([]) } },
        { provide: StaffAccessService, useValue: { hasCapability: () => true, status: () => 'ready' } },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventAgendaWorkspaceComponent);
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London', end_at: '2027-01-10T12:00:00Z', is_archived: false } as EventRecord);
    fixture.detectChanges();
  });

  it('formats agenda item times in the Event timezone', () => {
    const value = fixture.componentInstance.itemTime({ id: 1, title: 'Opening', description: '', start_at: '2027-01-10T10:00:00.000Z', revision: 1, speakers: [] });
    expect(value).toContain('10:00');
  });

  it('does not enable agenda mutation for archived Events', () => {
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London', end_at: '2027-01-10T12:00:00Z', is_archived: true } as EventRecord);
    fixture.detectChanges();
    expect(fixture.componentInstance.canManage()).toBe(false);
  });
});
