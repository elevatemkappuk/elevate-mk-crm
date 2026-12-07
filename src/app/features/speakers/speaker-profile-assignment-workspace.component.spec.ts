import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { EventsService } from '../../core/events/events.service';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ToastService } from '../../shared/ui/toast.service';
import { SpeakerProfileAssignmentWorkspaceComponent } from './speaker-profile-assignment-workspace.component';

describe('SpeakerProfileAssignmentWorkspaceComponent', () => {
  const speaker = { id: 9, first_name: 'Ada', last_name: 'Lovelace', is_archived: false, privacy_restricted: false, event_assignment_count: 1, event_series_assignment_count: 1 } as any;
  let service: { assignments: ReturnType<typeof vi.fn>; assign: ReturnType<typeof vi.fn>; updateAssignment: ReturnType<typeof vi.fn>; removeAssignment: ReturnType<typeof vi.fn>; reinstateAssignment: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = { assignments: vi.fn(() => of([])), assign: vi.fn(() => of({})), updateAssignment: vi.fn(() => of({})), removeAssignment: vi.fn(() => of({})), reinstateAssignment: vi.fn(() => of({})) };
    await TestBed.configureTestingModule({
      imports: [SpeakerProfileAssignmentWorkspaceComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
        { provide: SpeakerService, useValue: service },
        { provide: EventsService, useValue: { list: () => of({ results: [] }), listSeries: () => of({ results: [] }) } },
        { provide: StaffAccessService, useValue: { hasCapability: (capability: string) => capability === 'EVENTS_READ' || capability === 'EVENTS_EDIT' || capability === 'EVENTS_SERIES_MANAGE', status: () => 'ready' } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
  });

  it('separates Event and Event Series assignments and gates management by capability', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    fixture.detectChanges();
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

  it('keeps the authoritative Speaker role values and staff-facing labels', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;

    expect(component.selectedRole()).toBe('SPEAKER');
    expect(component.roles).toEqual([
      { value: 'SPEAKER', label: 'Speaker' },
      { value: 'KEYNOTE', label: 'Keynote Speaker' },
      { value: 'GUEST', label: 'Guest Speaker' },
      { value: 'PANELLIST', label: 'Panellist' },
      { value: 'MODERATOR', label: 'Moderator' },
      { value: 'HOST', label: 'Host' },
      { value: 'MC', label: 'MC' },
      { value: 'FACILITATOR', label: 'Facilitator' },
      { value: 'WORKSHOP_LEADER', label: 'Workshop Leader' },
      { value: 'INTERVIEWER', label: 'Interviewer' },
      { value: 'INTERVIEWEE', label: 'Interviewee' },
    ]);
  });

  it('preserves selected resource identifiers and distinguishes active and removed assignments', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 17, parent_name: 'Assigned event', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null } as any,
      { id: 2, assignment_type: 'EVENT_SERIES', parent_id: 19, parent_name: 'Removed series', primary_role: 'HOST', revision: 2, active: false, removed_at: '2026-12-06T10:00:00Z' } as any,
    ]);

    component.openAssign('event');
    component.selectParent(17);
    expect(component.selectedParentId()).toBeNull();
    expect(component.selectedAlreadyAssigned()).toBe(false);
    expect(component.isAssigned('event', 17)).toBe(true);
    component.openAssign('event-series');
    component.seriesOptions.set([{ id: 19, title: 'Removed series', first_start_at: '2026-12-06T10:00:00Z', is_active: false } as any]);
    component.selectParent(19);
    expect(component.selectedRemoved()?.parent_id).toBe(19);
  });

  it('binds the selected resource into the control and restores the placeholder when cleared', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.openAssign('event');
    component.eventOptions.set([{ id: 17, name: 'Annual Leadership Summit', start_at: '2026-12-06T10:00:00Z', status: 'SCHEDULED', publication_status: 'PUBLISHED' } as any]);
    component.drawerLoading.set(false);
    component.selectParent(17);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#profile-assignment-search') as HTMLInputElement;
    expect(input.value).toBe('Annual Leadership Summit');
    expect(component.selectedResourceLabel()).toBe('Annual Leadership Summit');

    component.toggleDropdown();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.resource-option.selected')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.option-check')).not.toBeNull();

    component.clearSelection();
    fixture.detectChanges();
    expect(component.selectedParentId()).toBeNull();
    expect((fixture.nativeElement.querySelector('#profile-assignment-search') as HTMLInputElement).getAttribute('placeholder')).toBe('Select an event');
  });

  it('submits the selected Event and Event Series identifiers with the Speaker role', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;

    component.openAssign('event');
    component.eventOptions.set([{ id: 17, name: 'Event', start_at: '2026-12-06T10:00:00Z', status: 'SCHEDULED', publication_status: 'PUBLISHED' } as any]);
    component.selectParent(17);
    expect(component.canSubmitAssignment()).toBe(true);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('[drawerFooter] .crm-button--primary') as HTMLButtonElement).disabled).toBe(false);
    component.submitAssignment();
    expect(service.assign).toHaveBeenCalledWith('event', 17, { speaker_id: 9, primary_role: 'SPEAKER' });

    component.openAssign('event-series');
    component.seriesOptions.set([{ id: 19, title: 'Series', first_start_at: '2026-12-06T10:00:00Z', is_active: true } as any]);
    component.selectParent(19);
    component.submitAssignment();
    expect(service.assign).toHaveBeenCalledWith('event-series', 19, { speaker_id: 9, primary_role: 'SPEAKER' });
  });

  it('renders authoritative counts and distinct empty states for both assignment panels', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    fixture.componentInstance.speaker = { ...speaker, event_assignment_count: 0, event_series_assignment_count: 2 };
    fixture.componentInstance.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event one', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null } as any,
      { id: 2, assignment_type: 'EVENT', parent_id: 11, parent_name: 'Event two', primary_role: 'HOST', revision: 1, active: true, removed_at: null } as any,
      { id: 3, assignment_type: 'EVENT_SERIES', parent_id: 12, parent_name: 'Series', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null } as any,
    ]);
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('2 active assignments');
    expect(text).toContain('1 active assignment');
    expect(text).toContain('Host');
  });

  it('opens a role editor and saves only a meaningful revision-protected change', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    const assignment = { id: 4, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 3, active: true, removed_at: null } as any;

    component.speaker = speaker;
    component.openRoleEditor(assignment);
    expect(component.roleDraft()).toBe('SPEAKER');
    component.saveRole();
    expect(service.updateAssignment).not.toHaveBeenCalled();

    component.roleDraft.set('HOST');
    component.saveRole();
    expect(service.updateAssignment).toHaveBeenCalledWith('event', 10, 4, 'HOST', 3);
  });

  it('renders direct accessible icon actions for active and removed assignments', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    fixture.detectChanges();
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null, start_at: '2026-12-06T10:00:00Z', status: 'SCHEDULED' } as any,
      { id: 2, assignment_type: 'EVENT_SERIES', parent_id: 11, parent_name: 'Series', primary_role: 'HOST', revision: 2, active: false, removed_at: '2026-12-06T10:00:00Z', start_at: '2026-12-06T10:00:00Z', status: 'ACTIVE' } as any,
    ]);
    component.loading.set(false);
    fixture.detectChanges();

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('.assignment-table .icon-button')) as HTMLElement[];
    expect(buttons).toHaveLength(5);
    expect(buttons.map(button => button.getAttribute('title'))).toEqual(expect.arrayContaining([
      'View event Event', 'Change role for Event', 'Remove assignment from Event',
      'View event series Series', 'Reinstate assignment for Series',
    ]));
    expect(fixture.nativeElement.querySelector('.action-menu')).toBeNull();
  });

  it('keeps resource names as links without redundant navigation chevrons', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null, start_at: '2026-12-06T10:00:00Z', status: 'SCHEDULED' } as any,
      { id: 2, assignment_type: 'EVENT_SERIES', parent_id: 11, parent_name: 'Series', primary_role: 'HOST', revision: 2, active: true, removed_at: null, start_at: '2026-12-06T10:00:00Z', status: 'ACTIVE' } as any,
    ]);
    component.loading.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.assignment-link')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.assignment-table .icon-button[aria-label^="View "]')).toHaveLength(2);
  });

  it('preserves explicit Event lifecycle and Event Series status presentation', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;

    expect(component.statusLabel({ assignment_type: 'EVENT', status: 'SCHEDULED' } as any)).toBe('Scheduled');
    expect(component.statusLabel({ assignment_type: 'EVENT', status: 'COMPLETED' } as any)).toBe('Completed');
    expect(component.statusLabel({ assignment_type: 'EVENT', status: 'CANCELLED' } as any)).toBe('Cancelled');
    expect(component.statusLabel({ assignment_type: 'EVENT_SERIES', status: 'ACTIVE' } as any)).toBe('Active');
    expect(component.statusLabel({ assignment_type: 'EVENT_SERIES', status: 'INACTIVE' } as any)).toBe('Inactive');
  });

  it('renders a Past badge for a scheduled Event whose end timestamp has passed', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    fixture.detectChanges();
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Past Event', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null, start_at: '2025-03-20T19:00:00Z', end_at: '2025-03-20T22:00:00Z', timezone: 'Europe/London', status: 'SCHEDULED', publication_status: 'PUBLISHED' } as any,
    ]);
    component.loading.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.assignment-table app-status-badge')?.textContent).toContain('Past');
  });

  it('renders aligned visible Actions headers for assignment tables', () => {
    const fixture = TestBed.createComponent(SpeakerProfileAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.speaker = speaker;
    component.assignments.set([
      { id: 1, assignment_type: 'EVENT', parent_id: 10, parent_name: 'Event', primary_role: 'SPEAKER', revision: 1, active: true, removed_at: null, start_at: '2026-12-06T10:00:00Z', status: 'SCHEDULED' } as any,
      { id: 2, assignment_type: 'EVENT_SERIES', parent_id: 11, parent_name: 'Series', primary_role: 'HOST', revision: 2, active: true, removed_at: null, status: 'ACTIVE' } as any,
    ]);
    component.loading.set(false);
    fixture.detectChanges();

    const tables = Array.from(fixture.nativeElement.querySelectorAll('.assignment-table')) as HTMLTableElement[];
    expect(tables).toHaveLength(2);
    expect(Array.from(tables[0].querySelectorAll('th')).map(cell => cell.textContent?.trim())).toEqual(['Event', 'Role', 'Date', 'Status', 'Actions']);
    expect(Array.from(tables[1].querySelectorAll('th')).map(cell => cell.textContent?.trim())).toEqual(['Event Series', 'Role', 'Status', 'Actions']);
    expect(fixture.nativeElement.querySelectorAll('td.row-actions > .icon-button')).toHaveLength(6);
  });
});
