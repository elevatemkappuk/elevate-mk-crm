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

  it('groups populated items by Event-local date and uses accessible compact actions', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.componentInstance.agenda.set({ agenda_id: 3, event_id: 7, publication_status: 'PUBLISHED', revision: 2, items: [
      { id: 1, title: 'Opening', description: 'Welcome', start_at: '2027-01-10T10:00:00.000Z', revision: 1, speakers: [{ event_speaker_id: 8, display_name: 'Ada Lovelace', primary_role: 'WORKSHOP_LEADER' }] },
      { id: 2, title: 'Close', description: '', start_at: '2027-01-11T10:00:00.000Z', revision: 1, speakers: [] },
    ] });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.agenda-day-group')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.agenda-item__time')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Workshop Leader');
    expect(fixture.nativeElement.textContent).toContain('Ada Lovelace');
    expect(fixture.nativeElement.querySelectorAll('.agenda-item__actions .icon-button')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('[aria-label="Edit agenda item Opening"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="Remove agenda item Opening"]')).not.toBeNull();
  });

  it('builds a safe removal confirmation with the published-agenda consequence', () => {
    fixture.componentInstance.agenda.set({ agenda_id: 3, event_id: 7, publication_status: 'PUBLISHED', revision: 2, items: [
      { id: 1, title: '<Opening>', description: '', start_at: '2027-01-10T10:00:00.000Z', revision: 1, speakers: [] },
    ] });

    expect(fixture.componentInstance.deleteConfirmation(fixture.componentInstance.agenda()!.items[0]!)).toEqual({
      before: 'Are you sure you want to remove ',
      emphasis: '<Opening>',
      after: ' from this agenda?\n\nThis removes the item from the programme. The final published agenda item will also return the agenda to Draft. The Event publication state will remain unchanged.',
    });
  });

  it('keeps the agenda action in the shared section header without duplicating it in the empty state', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.detectChanges();

    const actions = fixture.nativeElement.querySelectorAll('.crm-section-heading__actions .crm-button--secondary') as NodeListOf<Element>;
    expect(Array.from(actions).some((button) => button.textContent?.includes('Add item'))).toBe(true);
    expect(fixture.nativeElement.querySelector('.agenda-empty-state .crm-button')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No agenda items yet');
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

  it('uses only a time control for a single-day Event and defaults it to the Event start', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.event_day.value).toBe('2027-01-10');
    expect(fixture.componentInstance.form.controls.start_time.value).toBe('10:00');
    expect(fixture.componentInstance.eventSpansMultipleDays()).toBe(false);
    expect(fixture.componentInstance.selectedDayBoundaryLabel()).toContain('10:00–12:00');
    expect(fixture.nativeElement.querySelector('#agenda-item-start-time')?.type).toBe('time');
    expect(fixture.nativeElement.querySelector('#agenda-item-day')).toBeNull();
  });

  it('restricts multi-day Events to Event-local calendar days and preserves edit day and time', () => {
    fixture.componentRef.setInput('event', { id: 7, timezone: 'Europe/London', start_at: '2027-01-10T23:00:00Z', end_at: '2027-01-12T01:00:00Z', is_archived: false } as EventRecord);
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    fixture.detectChanges();

    expect(fixture.componentInstance.eventDays()).toEqual(['2027-01-10', '2027-01-11', '2027-01-12']);
    expect(fixture.componentInstance.form.controls.event_day.value).toBe('2027-01-10');
    expect(fixture.componentInstance.form.controls.start_time.value).toBe('23:00');
    expect(fixture.nativeElement.querySelectorAll('#agenda-item-day option')).toHaveLength(3);

    const item = { id: 4, title: 'Panel', description: '', start_at: '2027-01-11T14:30:00.000Z', revision: 3, speakers: [] };
    fixture.componentInstance.openEdit(item);
    expect(fixture.componentInstance.form.controls.event_day.value).toBe('2027-01-11');
    expect(fixture.componentInstance.form.controls.start_time.value).toBe('14:30');
  });

  it('does not enable submission for a time outside the selected Event-day boundary', () => {
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    fixture.componentInstance.form.patchValue({ title: 'Panel', start_time: '12:01' });

    expect(fixture.componentInstance.canSubmit()).toBe(false);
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
    fixture.componentInstance.form.controls.start_time.setValue('10:30');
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
    fixture.componentInstance.form.patchValue({ title: 'Panel', start_time: '10:30' });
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
