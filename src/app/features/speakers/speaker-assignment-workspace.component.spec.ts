import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ToastService } from '../../shared/ui/toast.service';
import { SpeakerAssignmentWorkspaceComponent } from './speaker-assignment-workspace.component';

describe('SpeakerAssignmentWorkspaceComponent', () => {
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let capabilities: Set<string>;

  beforeEach(async () => {
    capabilities = new Set(['EVENTS_READ', 'EVENTS_EDIT', 'EVENTS_SERIES_MANAGE', 'EVENTS_CREATE']);
    service = {
      listAssignments: vi.fn(() => of([])), list: vi.fn(() => of({ results: [] })), assign: vi.fn(() => of({})),
      updateAssignment: vi.fn(() => of({})), removeAssignment: vi.fn(() => of({})), reinstateAssignment: vi.fn(() => of({})),
      photoPreviewUrl: vi.fn(() => '/media/speaker/1'),
    };
    await TestBed.configureTestingModule({
      imports: [SpeakerAssignmentWorkspaceComponent],
      providers: [
        { provide: SpeakerService, useValue: service },
        { provide: StaffAccessService, useValue: { hasCapability: (capability: string) => capabilities.has(capability) } },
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

  it('loads an initial candidate page when the add drawer opens and preserves selected value state', () => {
    const fixture = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent);
    const component = fixture.componentInstance;
    component.parentType = 'event';
    component.parentId = 12;
    component.openAssign();
    expect(component.drawerOpen()).toBe(true);
    expect(service['list']).toHaveBeenCalledWith(expect.objectContaining({ q: '', page: 1, page_size: 25, ordering: 'name' }));
    const speaker = { id: 7, first_name: 'Ada', last_name: 'Lovelace' } as any;
    component.select(speaker);
    expect(component.selectedId()).toBe(7);
    expect(component.selectedLabel()).toBe('Ada Lovelace');
    component.clearSelection();
    expect(component.selectedId()).toBeNull();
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

  it('supports capability-aware mode switching while preserving the selected role', () => {
    const component = TestBed.createComponent(SpeakerAssignmentWorkspaceComponent).componentInstance;
    component.parentType = 'event-series';
    component.parentId = 12;
    component.role.set('HOST');
    component.openAssign();
    component.switchMode(true);
    expect(component.createMode()).toBe(true);
    expect(component.role()).toBe('HOST');
    component.switchMode(false);
    expect(component.createMode()).toBe(false);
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
});
