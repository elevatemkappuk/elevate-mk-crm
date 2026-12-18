import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/http/api-config';
import { AuthService } from '../../core/auth/auth.service';
import { EventsService } from '../../core/events/events.service';
import { PeopleService } from '../../core/people/people.service';
import { AttendanceRestrictionsPanelComponent } from './attendance-restrictions-panel.component';

describe('AttendanceRestrictionsPanelComponent', () => {
  let fixture: ComponentFixture<AttendanceRestrictionsPanelComponent>;
  let people: PeopleService;
  let events: EventsService;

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
    events = TestBed.inject(EventsService);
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

  it('creates an All Events restriction without a manual Event identifier', () => {
    const service = vi.spyOn(people, 'createAttendanceRestriction').mockReturnValue(of({} as any));
    fixture.componentInstance.scopeMode.set('all');
    fixture.componentInstance.reason.set('Safeguarding concern');
    fixture.componentInstance.create();
    expect(service).toHaveBeenCalledWith(12, { event_id: null, reason: 'Safeguarding concern' });
  });

  it('emits a change notification after a restriction is created', () => {
    vi.spyOn(people, 'createAttendanceRestriction').mockReturnValue(of({} as any));
    const changed = vi.spyOn(fixture.componentInstance.changed, 'emit');
    fixture.componentInstance.reason.set('Safeguarding concern');

    fixture.componentInstance.create();

    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('does not submit a Specific Event restriction until an Event is selected', () => {
    const service = vi.spyOn(people, 'createAttendanceRestriction').mockReturnValue(of({} as any));
    fixture.componentInstance.scopeMode.set('event');
    fixture.componentInstance.reason.set('Safeguarding concern');
    fixture.componentInstance.create();
    expect(service).not.toHaveBeenCalled();
  });

  it('collapses the Event picker after selection without losing the reason draft', () => {
    const event = { id: 44, name: 'Community breakfast', start_at: '2026-12-20T10:00:00Z', status: 'SCHEDULED', publication_status: 'PUBLISHED' } as any;
    fixture.componentInstance.scopeMode.set('event');
    fixture.componentInstance.reason.set('Safeguarding concern');
    fixture.componentInstance.eventResults.set([event]);
    fixture.componentInstance.selectEvent(event);
    expect(fixture.componentInstance.selectedEvent()?.id).toBe(44);
    fixture.componentInstance.clearEventSelection();
    expect(fixture.componentInstance.selectedEventId()).toBeNull();
    expect(fixture.componentInstance.reason()).toBe('Safeguarding concern');
  });

  it('uses filter-specific empty-state copy', () => {
    expect(fixture.componentInstance.emptyStateMessage()).toBe('No active restrictions.');
    fixture.componentInstance.status.set('removed');
    expect(fixture.componentInstance.emptyStateMessage()).toBe('No removed restrictions.');
    fixture.componentInstance.status.set('all');
    expect(fixture.componentInstance.emptyStateMessage()).toBe('No restriction history.');
  });

  it('requires a reason before removing an active restriction', () => {
    fixture.componentInstance.requestRemoval({ id: 3, person_id: 12, event_id: null, event_name: null, active: true, reason: 'Reason', imposed_by: null, imposed_at: '', removal_reason: null, removed_by: null, removed_at: null });
    fixture.componentInstance.remove();
    expect(fixture.componentInstance.removal()).not.toBeNull();
  });

  it('emits a change notification after a restriction is removed', () => {
    vi.spyOn(people, 'removeAttendanceRestriction').mockReturnValue(of({} as any));
    const changed = vi.spyOn(fixture.componentInstance.changed, 'emit');
    const item = { id: 3, person_id: 12, event_id: null, event_name: null, active: true, reason: 'Reason', imposed_by: null, imposed_at: '', removal_reason: null, removed_by: null, removed_at: null };
    fixture.componentInstance.requestRemoval(item);
    fixture.componentInstance.removalReason.set('No longer required');

    fixture.componentInstance.remove();

    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('shows restriction pagination metadata and uses the administrator email fallback', () => {
    fixture.componentInstance.data.set({
      count: 26,
      next: '/api/v1/people/12/attendance-restrictions/?page=2',
      previous: null,
      results: [],
    });
    expect(fixture.componentInstance.totalPages()).toBe(2);
    expect(fixture.componentInstance.actorLabel({ id: 7, email: 'administrator@example.com', name: '' })).toBe('administrator@example.com');
  });

  it('ignores an older Event search response after a newer search begins', () => {
    const older = new Subject<any>();
    const newer = new Subject<any>();
    vi.spyOn(events, 'list').mockReturnValueOnce(older).mockReturnValueOnce(newer);

    fixture.componentInstance.searchEvents('old');
    fixture.componentInstance.searchEvents('new');
    older.next({ results: [{ id: 1, name: 'Old Event' }] });
    newer.next({ results: [{ id: 2, name: 'New Event' }] });

    expect(fixture.componentInstance.eventResults().map(event => event.id)).toEqual([2]);
    expect(fixture.componentInstance.selectedEventId()).toBeNull();
  });

  it('clears the loading state when a pending Event search is cleared', () => {
    const pending = new Subject<any>();
    vi.spyOn(events, 'list').mockReturnValue(pending);

    fixture.componentInstance.searchEvents('old');
    expect(fixture.componentInstance.eventSearchLoading()).toBe(true);
    fixture.componentInstance.searchEvents('');

    expect(fixture.componentInstance.eventSearchLoading()).toBe(false);
    pending.next({ results: [{ id: 1, name: 'Old Event' }] });
    expect(fixture.componentInstance.eventResults()).toEqual([]);
  });
});
