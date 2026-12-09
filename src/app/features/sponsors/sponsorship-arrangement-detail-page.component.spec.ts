import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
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
  const arrangement = {
    id: 12,
    sponsor: { display_name: 'Example Sponsor', is_archived: false },
    status: 'CONFIRMED',
    effective_status: 'ACTIVE',
    revision: 7,
    recognition_status: 'PRIVATE',
    available_recognition_actions: ['AUTHORISE'],
    available_actions: ['renew'],
  } as unknown as SponsorshipArrangement;

  beforeEach(async () => {
    authorizeCalls = [];
    arrangementLoads = 0;
    activityLoads = 0;
    renewCalls = [];
    await TestBed.configureTestingModule({
      imports: [SponsorshipArrangementDetailPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '12' } } } },
        { provide: AuthService, useValue: { currentUser: () => ({ staff_roles: ['CRM_MANAGER'] }) } },
        { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } },
        {
          provide: SponsorsService,
          useValue: {
            arrangement: () => { arrangementLoads += 1; return of(arrangement); },
            arrangementChildren: () => of({ count: 0, next: null, previous: null, results: [] }),
            arrangementDocuments: () => of([]),
            arrangementActivity: () => { activityLoads += 1; return of({ count: 0, next: null, previous: null, results: [] }); },
            authorizeArrangementPublicRecognition: (id: number, payload: unknown) => {
              authorizeCalls.push({ id, payload });
              return of({ arrangement_id: id, revision: 8, operation: 'AUTHORISE', arrangement: { ...arrangement, revision: 8, recognition_status: 'AUTHORISED', available_recognition_actions: ['WITHDRAW'] }, recognition_count: 1, recognitions: [] });
            },
            renewArrangement: (id: number, payload: unknown) => { renewCalls.push({ id, payload }); return of({ ...arrangement, id, status: 'DRAFT', available_actions: [] }); },
          },
        },
        { provide: ProtectedMediaService, useValue: {} },
        { provide: ToastService, useValue: { success: () => undefined, error: () => undefined } },
        provideRouter([]),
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

  it('keeps the amendment action disabled for a whitespace-only reason', () => {
    const component = fixture.componentInstance;
    component.amendForm.controls.reason.setValue('   ');
    expect(component.amendForm.invalid).toBe(true);
    component.amendForm.controls.reason.setValue('Agreed scope change');
    expect(component.amendForm.valid).toBe(true);
  });

  it('submits renewal only when the backend exposes the renewal action and preserves the source detail', () => {
    const component = fixture.componentInstance;
    component.renewForm.controls.reason.setValue('Prepare the next period');
    component.renew();
    expect(renewCalls).toEqual([{ id: 12, payload: expect.objectContaining({ expected_revision: 7, reason: 'Prepare the next period' }) }]);
    expect(component.item()?.id).toBe(12);
    expect(component.item()?.status).toBe('CONFIRMED');
  });

  it('does not infer renewal eligibility from effective status', () => {
    const component = fixture.componentInstance;
    component.item.set({ ...arrangement, available_actions: [] });
    component.renewForm.controls.reason.setValue('No backend action');
    component.renew();
    expect(renewCalls).toHaveLength(0);
  });
});
