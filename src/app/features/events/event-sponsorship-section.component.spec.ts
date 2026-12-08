import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ToastService } from '../../shared/ui/toast.service';
import { EventSponsorshipSectionComponent } from './event-sponsorship-section.component';

describe('EventSponsorshipSectionComponent', () => {
  let fixture: ComponentFixture<EventSponsorshipSectionComponent>;
  let access: { status: ReturnType<typeof vi.fn>; hasCapability: ReturnType<typeof vi.fn> };
  let sponsors: { eventSponsorships: ReturnType<typeof vi.fn>; eventSeriesSponsorships: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    access = { status: vi.fn(() => 'ready'), hasCapability: vi.fn(() => true) };
    sponsors = {
      eventSponsorships: vi.fn(() => of([])),
      eventSeriesSponsorships: vi.fn(() => of([])),
    };
    await TestBed.configureTestingModule({
      imports: [EventSponsorshipSectionComponent],
      providers: [
        { provide: StaffAccessService, useValue: access },
        { provide: SponsorsService, useValue: sponsors },
        { provide: AuthService, useValue: { currentUser: vi.fn(() => ({ staff_roles: ['CRM_MANAGER'] })) } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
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
    expect(fixture.nativeElement.textContent).toContain('No sponsorship arrangements yet');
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
});
