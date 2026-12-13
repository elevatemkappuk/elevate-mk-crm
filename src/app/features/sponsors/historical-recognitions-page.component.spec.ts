import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ToastService } from '../../shared/ui/toast.service';
import { HistoricalRecognitionsPageComponent } from './historical-recognitions-page.component';

describe('HistoricalRecognitionsPageComponent', () => {
  let fixture: ComponentFixture<HistoricalRecognitionsPageComponent>;
  let component: HistoricalRecognitionsPageComponent;
  let historicalRecognitions: ReturnType<typeof vi.fn>;
  let authorizeHistoricalRecognition: ReturnType<typeof vi.fn>;
  let correctHistoricalRecognition: ReturnType<typeof vi.fn>;
  let toastSuccess: ReturnType<typeof vi.fn>;
  let toastError: ReturnType<typeof vi.fn>;
  const access = { status: signal<'ready'>('ready'), hasCapability: vi.fn().mockReturnValue(true) };
  const user = { id: 1, staff_roles: ['CRM_VIEWER'] };

  beforeEach(async () => {
    user.staff_roles = ['CRM_VIEWER'];
    historicalRecognitions = vi.fn().mockReturnValue(of({ count: 0, next: null, previous: null, results: [] }));
    authorizeHistoricalRecognition = vi.fn().mockReturnValue(of({}));
    correctHistoricalRecognition = vi.fn().mockReturnValue(of({}));
    toastSuccess = vi.fn();
    toastError = vi.fn();
    await TestBed.configureTestingModule({
      imports: [HistoricalRecognitionsPageComponent],
      providers: [
        provideRouter([]),
        { provide: StaffAccessService, useValue: access },
        { provide: AuthService, useValue: { currentUser: signal(user) } },
        { provide: SponsorsService, useValue: { historicalRecognitions, authorizeHistoricalRecognition, correctHistoricalRecognition } },
        { provide: ToastService, useValue: { success: toastSuccess, error: toastError } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HistoricalRecognitionsPageComponent);
    component = fixture.componentInstance;
  });

  it('loads immediately when access is already ready and renders the empty state', () => {
    fixture.detectChanges();

    expect(historicalRecognitions).toHaveBeenCalledTimes(1);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No historical recognition yet');
  });

  it('clears loading and exposes a retryable error when the request fails', () => {
    historicalRecognitions.mockReturnValue(throwError(() => ({ status: 500 })));
    component.load();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.error()).toBe("We couldn't complete this request. Please try again. If the problem continues, contact support.");
    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Retry');
  });

  it('renders historical identity, verified Event end and separate completion time', () => {
    historicalRecognitions.mockReturnValue(of({ count: 1, next: null, previous: null, results: [{
      id: 4, event_id: 24, event_name: 'Completed Event', event_end_at: '2026-12-08T21:00:00Z',
      event_timezone: 'Europe/London', completion_recorded_at: '2026-12-09T02:15:00Z', sponsor_id: 9,
      historical_display_name: 'Historical Sponsor', historical_branding_available: false,
      historical_branding_preview_url: null, recognition_order: 1, public_recognition_authorized: true,
      recognition_withdrawn: false, effective_at: '2026-12-08T21:00:00Z', recorded_at: '2026-12-09T02:15:00Z',
      revision: 1, corrected_at: null, source_arrangements: [{ id: 2, provenance: 'DIRECT', source_revision: 1 }],
      available_actions: [],
    }] }));
    component.load();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Historical Sponsor');
    expect(fixture.nativeElement.textContent).toContain('Event ended');
    expect(fixture.nativeElement.textContent).toContain('Completion recorded');
    expect(fixture.nativeElement.textContent).toContain('GMT');
    expect(fixture.nativeElement.textContent).not.toContain('GMTTimezone:');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('caption')).toBeNull();
    expect(component.timezoneAbbreviation('2026-12-08T21:00:00Z', 'Europe/London')).toBe('GMT');
  });

  it('provides withdrawal-specific copy and contextual historical details', () => {
    user.staff_roles = ['CRM_MANAGER'];
    const item = {
      id: 4, event_id: 24, event_name: 'Completed Event', event_end_at: '2026-12-08T21:00:00Z', event_timezone: 'Europe/London',
      completion_recorded_at: '2026-12-09T02:15:00Z', sponsor_id: 9, historical_display_name: 'Historical Sponsor',
      historical_branding_available: false, historical_branding_preview_url: null, recognition_order: 1,
      public_recognition_authorized: true, recognition_withdrawn: false, effective_at: '2026-12-08T21:00:00Z',
      recorded_at: '2026-12-09T02:15:00Z', revision: 1, corrected_at: null,
      source_arrangements: [{ id: 2, provenance: 'DIRECT', source_revision: 1 }], available_actions: ['withdraw'],
    };
    component.action.set({ item, kind: 'withdraw' });

    expect(component.message()).toContain("remove the Sponsor's public recognition");
    expect(component.message()).toContain('preserved branding');
    expect(component.contextItems().map(value => value.value)).toEqual(['Historical Sponsor', 'Completed Event', '8 Dec 2026, 21:00 GMT', 'Authorised']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.context-summary--compact')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-status-badge')?.textContent).toContain('Authorised');
    expect(fixture.nativeElement.querySelector('textarea')?.getAttribute('rows')).toBe('3');
  });

  it('uses action-specific success and failure notifications', () => {
    user.staff_roles = ['CRM_MANAGER'];
    const item = { id: 4, revision: 2, public_recognition_authorized: true, recognition_withdrawn: false } as any;
    component.action.set({ item, kind: 'withdraw' });
    component.justification.set('Approved withdrawal');
    component.confirm();
    expect(toastSuccess).toHaveBeenCalledWith('Historical recognition withdrawn');

    authorizeHistoricalRecognition.mockReturnValue(throwError(() => ({ status: 409 })));
    component.action.set({ item, kind: 'retrospective' });
    component.justification.set('Approved authorisation');
    component.confirm();
    expect(toastError).toHaveBeenCalledWith('Could not authorise historical recognition', expect.any(String));
  });

  it('submits one supported correction status and prevents unchanged corrections', () => {
    user.staff_roles = ['CRM_ADMIN'];
    const item = {
      id: 7, revision: 4, event_id: 24, event_name: 'Completed Event', event_timezone: 'Europe/London',
      event_end_at: '2026-12-08T21:00:00Z', completion_recorded_at: '2026-12-09T02:15:00Z', sponsor_id: 9,
      historical_display_name: 'Historical Sponsor', historical_branding_available: false,
      historical_branding_preview_url: null, recognition_order: 1, public_recognition_authorized: true,
      recognition_withdrawn: false, effective_at: '2026-12-08T21:00:00Z', recorded_at: '2026-12-09T02:15:00Z',
      corrected_at: null, source_arrangements: [], available_actions: ['correct'],
    } as any;
    component.action.set({ item, kind: 'correct' });
    component.justification.set('Corrected after reviewing the preserved record');

    component.confirm();
    expect(correctHistoricalRecognition).toHaveBeenCalledWith(7, {
      expected_revision: 4,
      justification: 'Corrected after reviewing the preserved record',
      public_recognition_authorized: false,
      recognition_withdrawn: false,
    });

    correctHistoricalRecognition.mockClear();
    component.action.set({ item, kind: 'correct' });
    component.correctionStatus.set('AUTHORISED');
    component.confirm();
    expect(correctHistoricalRecognition).not.toHaveBeenCalled();
  });

  it('offers only statuses different from the current historical status', () => {
    const item = { public_recognition_authorized: true, recognition_withdrawn: false, available_actions: ['correct'] } as any;
    component.action.set({ item, kind: 'correct' });

    expect(component.correctionOptions()).toEqual([
      { value: 'PRIVATE', label: 'Private' },
    ]);
  });

  it('uses Private and a neutral tone for unauthorised recognition', () => {
    const item = { public_recognition_authorized: false, recognition_withdrawn: false } as any;
    expect(component.recognitionLabel(item)).toBe('Private');
    expect(component.recognitionTone(item)).toBe('neutral');
  });

  it('uses the approved historical authorisation copy and teal eye action', () => {
    user.staff_roles = ['CRM_MANAGER'];
    const item = { id: 4, revision: 1, event_id: 24, event_name: 'Completed Event', event_timezone: 'Europe/London', event_end_at: '2026-12-08T21:00:00Z', historical_display_name: 'Historical Sponsor', public_recognition_authorized: false, recognition_withdrawn: false, available_actions: ['retrospective'] } as any;
    component.action.set({ item, kind: 'retrospective' });
    fixture.detectChanges();

    expect(component.title()).toBe('Authorise historical recognition?');
    expect(component.message()).toContain('Event publication and eligibility requirements');
    const button = fixture.nativeElement.querySelector('.crm-button--primary');
    expect(button?.textContent).toContain('Authorise recognition');
    expect(button?.classList.contains('confirm-button--caution')).toBe(false);
  });
});
