import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ProtectedMediaService } from '../../core/media/protected-media.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { ToastService } from '../../shared/ui/toast.service';
import { SponsorshipArrangementDetailPageComponent } from './sponsorship-arrangement-detail-page.component';

describe('SponsorshipArrangementDetailPageComponent public recognition', () => {
  let fixture: ComponentFixture<SponsorshipArrangementDetailPageComponent>;
  let authorizeCalls: Array<{ id: number; payload: unknown }>;
  let arrangementLoads: number;
  let activityLoads: number;
  let renewCalls: Array<{ id: number; payload: unknown }>;
  let amendCalls: Array<{ id: number; payload: unknown }>;
  let loadedArrangement: SponsorshipArrangement;
  const arrangement = {
    id: 12,
    sponsor: { display_name: 'Example Sponsor', is_archived: false },
    status: 'CONFIRMED',
    effective_status: 'ACTIVE',
    revision: 7,
    recognition_status: 'PRIVATE',
    available_recognition_actions: ['AUTHORISE'],
    available_actions: ['renew'],
    renewal_lineage: { predecessor: null, successors: [] },
  } as unknown as SponsorshipArrangement;

  beforeEach(async () => {
    authorizeCalls = [];
    arrangementLoads = 0;
    activityLoads = 0;
    renewCalls = [];
    amendCalls = [];
    loadedArrangement = arrangement;
    await TestBed.configureTestingModule({
      imports: [SponsorshipArrangementDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '12' }), queryParamMap: convertToParamMap({}) }, paramMap: of(convertToParamMap({ id: '12' })), queryParamMap: of(convertToParamMap({})) } },
        { provide: AuthService, useValue: { currentUser: () => ({ staff_roles: ['CRM_MANAGER'] }) } },
        { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } },
        {
          provide: SponsorsService,
          useValue: {
            arrangement: () => { arrangementLoads += 1; return of(loadedArrangement); },
            arrangementChildren: () => of({ count: 0, next: null, previous: null, results: [] }),
            arrangementDocuments: () => of([]),
            arrangementActivity: () => { activityLoads += 1; return of({ count: 0, next: null, previous: null, results: [] }); },
            authorizeArrangementPublicRecognition: (id: number, payload: unknown) => {
              authorizeCalls.push({ id, payload });
              loadedArrangement = { ...arrangement, revision: 8, recognition_status: 'AUTHORISED', available_recognition_actions: ['WITHDRAW'] } as SponsorshipArrangement;
              return of({ arrangement_id: id, revision: 8, operation: 'AUTHORISE', arrangement: loadedArrangement, recognition_count: 1, recognitions: [] });
            },
            renewArrangement: (id: number, payload: unknown) => { renewCalls.push({ id, payload }); return of({ ...arrangement, id, status: 'DRAFT', available_actions: [] }); },
            amendArrangement: (id: number, payload: unknown) => { amendCalls.push({ id, payload }); return of(loadedArrangement); },
          },
        },
        { provide: ProtectedMediaService, useValue: {} },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SponsorshipArrangementDetailPageComponent);
    fixture.detectChanges();
  });

  it('requires a justification before authorising public recognition', () => {
    const component = fixture.componentInstance;
    component.openPublicRecognitionAction('AUTHORISE');
    component.confirmPublicRecognitionAction();
    expect(authorizeCalls).toHaveLength(0);
  });

  it('sends the arrangement revision and justification, then reloads detail and activity', () => {
    const component = fixture.componentInstance;
    component.openPublicRecognitionAction('AUTHORISE');
    component.publicRecognitionJustification.set('Confirmed the Sponsor approval.');
    component.confirmPublicRecognitionAction();
    expect(authorizeCalls).toEqual([{ id: 12, payload: { expected_revision: 7, justification: 'Confirmed the Sponsor approval.' } }]);
    expect(component.item()?.recognition_status).toBe('AUTHORISED');
    expect(component.item()?.available_recognition_actions).toEqual(['WITHDRAW']);
    expect(arrangementLoads).toBeGreaterThan(1);
    expect(activityLoads).toBe(1);
  });

  it('uses teal confirmation for confirm and destructive icons for termination and cancellation', () => {
    const component = fixture.componentInstance;

    component.openAction('confirm');
    expect(component.lifecycleActionVariant()).toBe('primary');
    expect(component.lifecycleActionIconPath()).toContain('m5 12');
    component.closeAction();

    component.openAction('terminate');
    expect(component.lifecycleActionVariant()).toBe('destructive');
    expect(component.lifecycleActionIconPath()).toContain('M12 3a9 9');
    component.closeAction();

    component.openAction('cancel');
    expect(component.lifecycleActionVariant()).toBe('destructive');
    expect(component.lifecycleActionIconPath()).toContain('m-3 6');
  });

  it('provides the termination wording, reason prompt and authorised financial summary', () => {
    const component = fixture.componentInstance;
    component.item.set({
      ...arrangement,
      sponsor: { display_name: 'Example Sponsor', is_archived: false } as SponsorshipArrangement['sponsor'],
      contribution_type: 'FINANCIAL',
      is_private_projection: true,
      start_date: '2026-12-09',
      end_date: '2026-12-31',
      agreed_amount: '10000.00',
      received_amount: '2000.00',
      outstanding_amount: '8000.00',
    });
    component.openAction('terminate');

    expect(component.actionMessage()).toContain('This will end the sponsorship agreement early.');
    expect(component.actionReasonLabel()).toBe('Reason for termination');
    expect(component.actionReasonPlaceholder()).toBe('Explain why this sponsorship agreement is being terminated.');
    expect(component.terminationCompactContext()).toEqual(expect.objectContaining({
      primary: 'Example Sponsor',
      secondary: '9 Dec 2026 – 31 Dec 2026',
      metrics: [
        { label: 'Agreed', value: '£10,000.00' },
        { label: 'Received', value: '£2,000.00' },
        { label: 'Outstanding', value: '£8,000.00' },
      ],
    }));
  });

  it('uses the shared compact summary and cancellation wording', () => {
    const component = fixture.componentInstance;
    component.item.set({
      ...arrangement,
      sponsor: { display_name: 'Example Sponsor', is_archived: false } as SponsorshipArrangement['sponsor'],
      contribution_type: 'FINANCIAL',
      is_private_projection: true,
      start_date: '2026-12-09',
      end_date: '2026-12-31',
      agreed_amount: '10000.00',
      received_amount: '2000.00',
      outstanding_amount: '8000.00',
    });
    component.openAction('cancel');

    expect(component.actionMessage()).toContain('This will cancel the sponsorship agreement.');
    expect(component.actionMessage()).toContain('does not automatically waive outstanding obligations or refund payments.');
    expect(component.actionReasonLabel()).toBe('Reason for cancellation');
    expect(component.actionReasonPlaceholder()).toBe('Explain why this sponsorship agreement is being cancelled.');
    expect(component.actionLabel()).toBe('Cancel agreement');
    const context = component.lifecycleCompactContext();
    expect(context).toEqual(expect.objectContaining({ primary: 'Example Sponsor', status: 'Active', statusTone: 'success' }));
    expect(context?.secondary).toContain('9 Dec 2026');
    expect(context?.secondary).toContain('31 Dec 2026');
    expect((context?.metrics ?? []).map(metric => metric.label)).toEqual(['Agreed', 'Received', 'Outstanding']);
    expect((context?.metrics ?? []).map(metric => metric.value)).toEqual(['£10,000.00', '£2,000.00', '£8,000.00']);
  });

  it('does not expose termination financial values in a restricted projection', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, contribution_type: 'FINANCIAL', is_private_projection: false, agreed_amount: null, received_amount: null, outstanding_amount: null } as unknown as SponsorshipArrangement);
    component.openAction('terminate');

    expect(component.terminationCompactContext()?.metrics).toEqual([
      { label: 'Agreed', value: 'Restricted' },
      { label: 'Received', value: 'Restricted' },
      { label: 'Outstanding', value: 'Restricted' },
    ]);
  });

  it('keeps the amendment action disabled for a whitespace-only reason', () => {
    const component = fixture.componentInstance;
    component.amendForm.controls.reason.setValue('   ');
    expect(component.amendForm.invalid).toBe(true);
    component.amendForm.controls.reason.setValue('Agreed scope change');
    expect(component.amendForm.valid).toBe(true);
  });

  it('clears hidden financial amendment values when changing to non-financial', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, contribution_type: 'FINANCIAL', agreed_amount: '10000.00', received_amount: '2000.00', payment_due_date: '2026-12-31' } as SponsorshipArrangement);
    component.amendForm.patchValue({ contribution_type: 'NON_FINANCIAL', reason: 'Change to in-kind support', agreed_amount: '10000.00', received_amount: '2000.00', payment_due_date: '2026-12-31' });
    component.amend();
    expect(amendCalls[0].payload).toEqual(expect.objectContaining({ contribution_type: 'NON_FINANCIAL', agreed_amount: null, received_amount: '0', payment_due_date: null }));
  });

  it('submits renewal only when the backend exposes the renewal action and preserves the source detail', () => {
    const component = fixture.componentInstance;
    component.renewForm.controls.reason.setValue('Prepare the next period');
    component.renew();
    expect(renewCalls).toEqual([{ id: 12, payload: expect.objectContaining({ expected_revision: 7, reason: 'Prepare the next period' }) }]);
    expect(component.item()?.id).toBe(12);
    expect(component.item()?.status).toBe('CONFIRMED');
  });

  it('initialises renewal dates without carrying forward obsolete dates', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, start_date: '2026-12-09', end_date: '2026-12-31', payment_due_date: '2027-01-15', agreement_date: '2026-12-01' });
    component.openRenew();
    expect(component.renewForm.getRawValue()).toEqual(expect.objectContaining({ agreement_date: '', start_date: '2027-01-01', end_date: '', payment_due_date: '', agreed_amount: '' }));
  });

  it('leaves the renewal start date empty for an open-ended source arrangement', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, start_date: '2026-12-09', end_date: null });
    component.openRenew();
    expect(component.renewForm.controls.start_date.value).toBe('');
  });

  it('submits an explicitly selected agreement date', () => {
    const component = fixture.componentInstance;
    component.openRenew();
    component.renewForm.patchValue({ agreement_date: '2027-01-02', reason: 'Prepare the next period' });
    component.renew();
    expect(renewCalls[0].payload).toEqual(expect.objectContaining({ agreement_date: '2027-01-02' }));
  });

  it('does not infer renewal eligibility from effective status', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, available_actions: [] });
    component.renewForm.controls.reason.setValue('No backend action');
    component.renew();
    expect(renewCalls).toHaveLength(0);
  });

  it('shows renewal history only for backend-provided predecessor or successor relationships', () => {
    const component = fixture.componentInstance;
    expect(component.hasRenewalLineage(arrangement)).toBe(false);
    expect(component.hasRenewalLineage({
      ...arrangement,
      renewal_lineage: {
        predecessor: { id: 8, sponsor_name: 'Example Sponsor', start_date: '2026-01-01', end_date: '2026-12-31', effective_status: 'ENDED', agreed_amount: '1250.00' },
        successors: [],
      },
    } as SponsorshipArrangement)).toBe(true);
  });
});
