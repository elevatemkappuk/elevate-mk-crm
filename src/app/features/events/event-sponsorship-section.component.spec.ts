import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ToastService } from '../../shared/ui/toast.service';
import { EventSponsorshipSectionComponent } from './event-sponsorship-section.component';
import { ActivatedRoute } from '@angular/router';

describe('EventSponsorshipSectionComponent', () => {
  let fixture: ComponentFixture<EventSponsorshipSectionComponent>;
  let access: { status: ReturnType<typeof vi.fn>; hasCapability: ReturnType<typeof vi.fn> };
  let sponsors: { eventSponsorships: ReturnType<typeof vi.fn>; eventSeriesSponsorships: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    access = { status: vi.fn(() => 'ready'), hasCapability: vi.fn(() => true) };
    sponsors = {
      eventSponsorships: vi.fn(() => of([])),
      eventSeriesSponsorships: vi.fn(() => of([])),
    };
    toast = { success: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [EventSponsorshipSectionComponent],
      providers: [
        { provide: StaffAccessService, useValue: access },
        { provide: SponsorsService, useValue: sponsors },
        { provide: AuthService, useValue: { currentUser: vi.fn(() => ({ staff_roles: ['CRM_MANAGER'] })) } },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      ],
    }).compileComponents();
  });

  it('keeps the loading state while staff access is still being resolved', () => {
    access.status.mockReturnValue('loading');
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(true);
    expect(fixture.componentInstance.error()).toBeNull();
    expect(sponsors.eventSponsorships).not.toHaveBeenCalled();
  });

  it('renders the empty-state data path after an authorised empty response', () => {
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();

    expect(sponsors.eventSponsorships).toHaveBeenCalledWith(7);
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBeNull();
    expect(fixture.componentInstance.rows()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No sponsorship agreements yet');
    expect(fixture.nativeElement.textContent).toContain('Add an agreement to record sponsorship for this context.');
  });

  it('renders a permission error without requesting contextual sponsorships', () => {
    access.hasCapability.mockReturnValue(false);
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventSeriesId', 9);
    fixture.detectChanges();

    expect(sponsors.eventSeriesSponsorships).not.toHaveBeenCalled();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toContain('current Event permissions');
  });

  it('renders every arrangement source as a table row with separate recognition and visibility states', () => {
    sponsors.eventSponsorships.mockReturnValue(of([{
      sponsor_id: 4,
      sponsor: { display_name: 'Example Sponsor' },
      suppressed: false,
      recognition_authorized: true,
      arrangements: [
        { id: 10, scope: 'EVENT', revision: 1, publication_authorized: true, provenance: 'DIRECT', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null },
        { id: 11, scope: 'EVENT_SERIES', revision: 2, publication_authorized: false, provenance: 'INHERITED', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null },
      ],
    }]));
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.componentRef.setInput('eventUnpublished', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Authorised');
    expect(fixture.nativeElement.textContent).toContain('This Event is unpublished');
    expect(fixture.nativeElement.textContent).toContain('Direct Event');
    expect(fixture.nativeElement.textContent).toContain('Inherited from Event Series');
  });

  it('keeps a Draft commercial arrangement visible without exposing recognition controls', () => {
    sponsors.eventSponsorships.mockReturnValue(of([{
      sponsor_id: 4,
      sponsor: { display_name: 'Example Sponsor' },
      suppressed: false,
      recognition_authorized: true,
      arrangements: [
        { id: 10, scope: 'EVENT', status: 'DRAFT', revision: 1, publication_authorized: false, provenance: 'DIRECT', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null },
        { id: 11, scope: 'EVENT_SERIES', status: 'CONFIRMED', revision: 2, publication_authorized: true, provenance: 'INHERITED', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null },
      ],
    }]));
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Direct Event · Draft');
    expect(rows[0].querySelectorAll('button')).toHaveLength(0);
    expect(rows[1].querySelectorAll('button')).toHaveLength(2);
  });

  it('uses action-specific suppression wording and eye-off confirmation icon', () => {
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
    fixture.componentInstance.mutation.set({ eventId: 7, arrangementId: 10, kind: 'suppression', restore: false });
    fixture.detectChanges();

    expect(fixture.componentInstance.mutationTitle()).toBe('Hide public recognition?');
    expect(fixture.componentInstance.mutationReasonLabel()).toBe('Reason for hiding recognition');
    expect(fixture.componentInstance.mutationConfirmLabel()).toBe('Hide recognition');
    expect(fixture.componentInstance.mutationIconPath()).toContain('12 16');
  });

  it('uses unlink styling and sponsorship-specific wording for inherited exclusion', () => {
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
    fixture.componentInstance.mutation.set({ eventId: 7, arrangementId: 11, kind: 'exclusion', restore: false });

    expect(fixture.componentInstance.mutationTitle()).toBe('Exclude inherited sponsorship?');
    expect(fixture.componentInstance.mutationMessage()).toContain('exclude the inherited sponsorship from this Event only');
    expect(fixture.componentInstance.mutationReasonLabel()).toBe('Reason for exclusion');
    expect(fixture.componentInstance.mutationReasonPlaceholder()).toBe('Explain why this sponsorship is being excluded.');
    expect(fixture.componentInstance.mutationConfirmLabel()).toBe('Exclude sponsorship');
    expect(fixture.componentInstance.mutationIconPath()).toContain('M3 3l18 18');
  });

  it('uses teal link styling and reinstatement wording for inherited restoration', () => {
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
    fixture.componentInstance.mutation.set({ eventId: 7, arrangementId: 11, kind: 'exclusion', restore: true });

    expect(fixture.componentInstance.mutationTitle()).toBe('Reinstate inherited sponsorship?');
    expect(fixture.componentInstance.mutationReasonPlaceholder()).toBe('Explain why this sponsorship is being reinstated.');
    expect(fixture.componentInstance.mutationConfirmLabel()).toBe('Reinstate sponsorship');
    expect(fixture.componentInstance.mutationIconPath()).toContain('M8 12h8');
  });

  it('recovers the submitting state when request construction throws synchronously', () => {
    sponsors.eventSponsorships.mockReturnValue(of([{
      sponsor_id: 4, sponsor: { display_name: 'Example Sponsor' }, suppressed: false, recognition_authorized: true,
      arrangements: [{ id: 10, scope: 'EVENT', revision: 1, publication_authorized: true, provenance: 'DIRECT', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null }],
    }]));
    sponsors.eventSponsorships.mockReturnValue(of([]));
    const service = sponsors as unknown as { setEventRecognitionSuppression: ReturnType<typeof vi.fn> };
    service.setEventRecognitionSuppression = vi.fn(() => { throw new Error('synchronous request setup failure'); });
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
    fixture.componentInstance.rows.set([{
      sponsor_id: 4, sponsor: { display_name: 'Example Sponsor' } as any, suppressed: false, recognition_authorized: true,
      arrangements: [{ id: 10, scope: 'EVENT', revision: 1, publication_authorized: true, provenance: 'DIRECT', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null }],
    }]);
    fixture.componentInstance.mutation.set({ eventId: 7, arrangementId: 10, kind: 'suppression', restore: false });
    fixture.componentInstance.reason.set('Approved hiding reason');
    fixture.componentInstance.confirmMutation();

    expect(fixture.componentInstance.busy()).toBe(false);
  });

  it('shows an unmapped backend validation error in the confirmation dialog and toast', () => {
    sponsors.eventSponsorships.mockReturnValue(of([]));
    const service = sponsors as unknown as { setEventRecognitionSuppression: ReturnType<typeof vi.fn> };
    service.setEventRecognitionSuppression = vi.fn(() => throwError(() => new HttpErrorResponse({
      status: 400,
      error: { arrangement: ['The arrangement is not associated with this Event.'] },
    })));
    fixture = TestBed.createComponent(EventSponsorshipSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
    fixture.componentInstance.rows.set([{
      sponsor_id: 4, sponsor: { display_name: 'Example Sponsor' } as any, suppressed: false, recognition_authorized: true,
      arrangements: [{ id: 10, scope: 'EVENT', revision: 1, publication_authorized: true, provenance: 'DIRECT', excluded: false, suppressed: false, exclusion_revision: null, suppression_revision: null }],
    }]);
    fixture.componentInstance.mutation.set({ eventId: 7, arrangementId: 10, kind: 'suppression', restore: false });
    fixture.componentInstance.reason.set('Approved hiding reason');
    fixture.componentInstance.confirmMutation();

    expect(fixture.componentInstance.busy()).toBe(false);
    expect(fixture.componentInstance.submissionError()).toContain('not associated');
    expect(toast.error).toHaveBeenCalledWith('Could not hide recognition', expect.stringContaining('not associated'));
  });
});
