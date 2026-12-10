import { TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ToastService } from '../../shared/ui/toast.service';
import { API_CONFIG } from '../../core/http/api-config';
import { SpeakerAssignmentWorkspaceComponent } from './speaker-assignment-workspace.component';

describe('SpeakerAssignmentWorkspaceComponent', () => {
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let capabilities: Set<string>;
  let accessStatus: WritableSignal<'ready' | 'forbidden'>;

  beforeEach(async () => {
    capabilities = new Set(['EVENTS_READ', 'EVENTS_EDIT', 'EVENTS_SERIES_MANAGE', 'EVENTS_CREATE']);
    accessStatus = signal<'ready' | 'forbidden'>('ready');
    service = {
      listAssignments: vi.fn(() => of([])), list: vi.fn(() => of({ results: [] })), assign: vi.fn(() => of({})),
      updateAssignment: vi.fn(() => of({})), removeAssignment: vi.fn(() => of({})), reinstateAssignment: vi.fn(() => of({})),
      photoPreviewUrl: vi.fn(() => '/media/speaker/1'),
    };
    await TestBed.configureTestingModule({
      imports: [SpeakerAssignmentWorkspaceComponent],
      providers: [
        { provide: SpeakerService, useValue: service },
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: StaffAccessService, useValue: { status: accessStatus, hasCapability: (capability: string) => capabilities.has(capability) } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
  });

  it('uses the complete approved role labels and defaults new assignments to Speaker', () => {
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    expect(component.role()).toBe('SPEAKER');
    expect(component.label('KEYNOTE')).toBe('Keynote Speaker');
    expect(component.label('GUEST')).toBe('Guest Speaker');
    expect(component.label('WORKSHOP_LEADER')).toBe('Workshop Leader');
  });

  it('uses the shared section header action and empty-state presentation', () => {
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    fixture.componentRef.setInput('parentType', 'event');
    fixture.componentRef.setInput('parentId', 12);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.crm-section-heading__actions .crm-button--secondary')?.textContent).toContain('Add speaker');
    expect(fixture.nativeElement.textContent).toContain('No speakers assigned yet');
    expect(fixture.nativeElement.textContent).toContain('Add speakers to build your event speaker lineup.');
  });

  it('loads an initial candidate page when the add drawer opens and preserves selected value state', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    component.openAssign();
    vi.advanceTimersByTime(250);
    expect(component.drawerOpen()).toBe(true);
    expect(service['list']).toHaveBeenCalledWith(expect.objectContaining({ q: '', page: 1, page_size: 25, ordering: 'name' }));
    const speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace' } as any;
    component.select(speaker);
    expect(component.selectedId()).toBe(7);
    expect(component.selectedLabel()).toBe('Ada Lovelace');
    component.clearSelection();
    expect(component.selectedId()).toBeNull();
    vi.useRealTimers();
    fixture.destroy();
  });

  it('clears the selected speaker, reopens the list and preserves the primary role', () => {
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    component.role.set('HOST');
    component.selectedId.set(7);
    component.selectedSpeaker.set({ id: 7, first_name: 'Ada', last_name: 'Lovelace' } as any);
    component.search.set('Ada');
    component.dropdownOpen.set(false);
    component.clearSelection();
    expect(component.selectedId()).toBeNull();
    expect(component.selectedSpeaker()).toBeNull();
    expect(component.search()).toBe('');
    expect(component.dropdownOpen()).toBe(true);
    expect(component.role()).toBe('HOST');
  });

  it('keeps removed assignments out of ordinary assignment submission', () => {
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    const speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace' } as any;
    component.assignments.set([{ id: 3, speaker, primary_role: 'SPEAKER', revision: 2, active: false } as any]);
    component.selectedId.set(7);
    component.assign();
    expect(service['assign']).not.toHaveBeenCalled();
  });

  it('supports capability-aware mode switching with the default new-assignment role', () => {
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    component.parentType = 'event-series';
    component.parentId = 12;
    component.openAssign();
    component.switchMode(true);
    expect(component.createMode()).toBe(true);
    expect(component.role()).toBe('SPEAKER');
    component.switchMode(false);
    expect(component.createMode()).toBe(false);
  });

  it('disables Create and assign while required new Speaker fields are invalid', () => {
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    component.openAssign();
    component.openCreate();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const button = Array.from(buttons).find((item) => item.textContent?.includes('Create and assign')) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fixture.destroy();
  });

  it('does not expose new Speaker creation without both read and create capabilities', () => {
    capabilities.delete('EVENTS_READ');
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    expect(component.canCreate()).toBe(false);
    capabilities.add('EVENTS_READ');
    capabilities.delete('EVENTS_CREATE');
    expect(component.canCreate()).toBe(false);
  });

  it('keeps existing Speaker assignment available without the create capability', () => {
    capabilities.delete('EVENTS_CREATE');
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    fixture.detectChanges();

    expect(component.canManage()).toBe(true);
    expect(component.canCreate()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Add speaker');

    component.openAssign();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Existing speaker');
    component.selectedId.set(7);
    component.assign();
    expect(service['assign']).toHaveBeenCalledWith('event', 12, { speaker_id: 7, primary_role: 'SPEAKER' });
    fixture.destroy();
  });

  it('uses the Event Series management capability for existing assignment access', () => {
    capabilities.delete('EVENTS_CREATE');
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    component.parentType = 'event-series';
    component.parentId = 12;

    expect(component.canManage()).toBe(true);
    expect(component.canCreate()).toBe(false);
    component.selectedId.set(7);
    component.assign();
    expect(service['assign']).toHaveBeenCalledWith('event-series', 12, { speaker_id: 7, primary_role: 'SPEAKER' });
  });

  it('closes assignment controls when access is invalidated while open', () => {
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    component.openAssign();
    expect(component.drawerOpen()).toBe(true);

    accessStatus.set('forbidden');
    fixture.detectChanges();

    expect(component.drawerOpen()).toBe(false);
    expect(component.dropdownOpen()).toBe(false);
    fixture.destroy();
  });
});
