import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { EventsService } from '../../core/events/events.service';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SpeakerProfileAssignmentWorkspaceComponent } from './speaker-profile-assignment-workspace.component';

describe('SpeakerProfileAssignmentWorkspaceComponent', () => {
  const speaker = { id: 9, first_name: 'Ada', last_name: 'Lovelace', is_archived: false, privacy_restricted: false, event_assignment_count: 1, event_series_assignment_count: 1 } as any;
  let service: { assignments: ReturnType<typeof vi.fn>; assign: ReturnType<typeof vi.fn>; updateAssignment: ReturnType<typeof vi.fn>; removeAssignment: ReturnType<typeof vi.fn>; reinstateAssignment: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = { assignments: vi.fn(() => of([])), assign: vi.fn(() => of({})), updateAssignment: vi.fn(() => of({})), removeAssignment: vi.fn(() => of({})), reinstateAssignment: vi.fn(() => of({})) };
    await TestBed.configureTestingModule({
      imports: [SpeakerProfileAssignmentWorkspaceComponent],
      providers: [
        { provide: SpeakerService, useValue: service },
        { provide: EventsService, useValue: { list: () => of({ results: [] }), listSeries: () => of({ results: [] }) } },
        { provide: StaffAccessService, useValue: { hasCapability: (capability: string) => capability === 'EVENTS_READ' || capability === 'EVENTS_EDIT' || capability === 'EVENTS_SERIES_MANAGE', status: () => 'ready' } },
      ],
    }).compileComponents();
  });

  it('separates Event and Event Series assignments and gates management by capability', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 2, active: true, removed_at: null } as any,
      { id: 2, assignment_type: 'EVENT_SERIES', parent_id: 11, parent_name: 'Series', primary_role: 'HOST', revision: 3, active: true, removed_at: null } as any,
      { id: 3, assignment_type: 'EVENT', parent_id: 12, parent_name: 'Removed Event', primary_role: 'MC', revision: 4, active: false, removed_at: '2026-12-06T10:00:00Z' } as any,
    ]);
    expect(component.active('EVENT')).toHaveLength(1);
    expect(component.active('EVENT_SERIES')).toHaveLength(1);
    expect(component.removed()).toHaveLength(1);
    expect(component.canEventManage()).toBe(true);
    expect(component.canSeriesManage()).toBe(true);
  });

  it('starts profile assignment with the approved SPEAKER role and prevents a no-op role update', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.openAssign('event');
    expect(component.selectedRole()).toBe('SPEAKER');
    component.changeRole({ id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 2, active: true, removed_at: null } as any, 'SPEAKER');
    expect(service.updateAssignment).not.toHaveBeenCalled();
  });

  it('renders authoritative counts and distinct empty states for both assignment panels', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    fixture.componentInstance.speaker = { ...speaker, event_assignment_count: 0, event_series_assignment_count: 2 };
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('0 active assignments');
    expect(text).toContain('2 active assignments');
    expect(text).toContain('No event assignments');
    expect(text).toContain('This speaker has not been assigned to any events.');
    expect(text).toContain('No event series assignments');
    expect(text).toContain('This speaker has not been assigned to any event series.');
  });
});
