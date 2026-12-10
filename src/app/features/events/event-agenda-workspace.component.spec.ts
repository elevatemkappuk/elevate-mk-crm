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
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London', start_at: '2027-01-10T10:00:00Z', end_at: '2027-01-10T12:00:00Z', is_archived: false } as EventRecord);
    fixture.detectChanges();
  });

  it('formats agenda item times in the Event timezone', () => {
    const value = fixture.componentInstance.itemTime({ id: 1, title: 'Opening', description: '', start_at: '2027-01-10T10:00:00.000Z', revision: 1, speakers: [] });
    expect(value).toContain('10:00');
  });

  it('does not enable agenda mutation for archived Events', () => {
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London', start_at: '2027-01-10T10:00:00Z', end_at: '2027-01-10T12:00:00Z', is_archived: true } as EventRecord);
    fixture.detectChanges();
    expect(fixture.componentInstance.canManage()).toBe(false);
  });

  it('formats the drawer schedule with the Event timezone and both boundaries', () => {
    expect(fixture.componentInstance.eventScheduleLabel()).toContain('10 Jan');
    expect(fixture.componentInstance['agendaBoundaryMessage']()).toContain('before');
  });

  it('preserves API speaker identifiers when opening an item for editing', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openEdit({ id: 4, title: 'Panel', description: '', start_at: '2027-01-10T10:30:00.000Z', revision: 3, speakers: [{ event_speaker_id: 22, display_name: 'Ada Lovelace', primary_role: 'WORKSHOP_LEADER' }] });
    expect(fixture.componentInstance.form.controls.event_speaker_ids.value).toEqual([22]);
  });

  it('shows an error only for the missing Title when the other fields are valid', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    fixture.componentInstance.form.controls.start_at.setValue('2027-01-10T10:30');
    fixture.componentInstance.save();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('This field is required.');
    expect(fixture.nativeElement.textContent).not.toContain('Review this field.');
    expect(fixture.nativeElement.querySelector('#agenda-start-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('#agenda-description-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('#agenda-speakers-error')).toBeNull();
  });

  it('enables creation only when the agenda form is valid and the schedule is usable', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    fixture.componentInstance.form.patchValue({ title: 'Panel', start_at: '2027-01-10T10:30' });
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });

  it('disables an unchanged agenda edit while allowing a meaningful change', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    const item = { id: 4, title: 'Panel', description: '', start_at: '2027-01-10T10:30:00.000Z', revision: 3, speakers: [] };
    fixture.componentInstance.openEdit(item);
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    fixture.componentInstance.form.controls.title.setValue('Updated panel');
    expect(fixture.componentInstance.canSubmit()).toBe(true);
  });
});
