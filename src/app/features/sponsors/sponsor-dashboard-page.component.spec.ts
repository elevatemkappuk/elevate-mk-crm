import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorDashboardService } from '../../core/sponsors/sponsor-dashboard.service';
import { SponsorDashboardData } from '../../core/sponsors/sponsor-dashboard.types';
import { AuthService } from '../../core/auth/auth.service';
import { SponsorDashboardPageComponent } from './sponsor-dashboard-page.component';

describe('SponsorDashboardPageComponent', () => {
  let fixture: ComponentFixture<SponsorDashboardPageComponent>;
  let access: { hasCapability: ReturnType<typeof vi.fn>; state: ReturnType<typeof vi.fn> };

  const projection: SponsorDashboardData = {
    period: { key: 'current_year', start_date: '2026-01-01', end_date: '2026-12-31', semantics: 'inclusive' },
    sponsors: { total: 1, active: 1, archived: 0, classification_counts: [] },
    arrangements: null,
    financial: null, fulfilment: null, expiry: null, overdue: null, non_financial: null, financial_data_available: false,
  };

  beforeEach(async () => {
    access = { hasCapability: vi.fn().mockReturnValue(true), state: vi.fn().mockReturnValue({ status: 'ready' }) };
    await TestBed.configureTestingModule({
      imports: [SponsorDashboardPageComponent],
      providers: [
        { provide: StaffAccessService, useValue: access },
        { provide: AuthService, useValue: { currentUser: () => null } },
        { provide: SponsorDashboardService, useValue: { load: vi.fn().mockReturnValue(of(projection)) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SponsorDashboardPageComponent);
    fixture.detectChanges();
  });

  it('fails closed when Sponsor read capability is absent', () => {
    access.hasCapability.mockReturnValue(false);
    fixture.componentInstance.load();
    expect(fixture.componentInstance.error()).toContain('permission');
    expect(fixture.componentInstance.data()).toBeNull();
  });

  it('ignores a late response from an older period request', () => {
    const first = new Subject<SponsorDashboardData>();
    const second = new Subject<SponsorDashboardData>();
    const service = TestBed.inject(SponsorDashboardService) as unknown as { load: ReturnType<typeof vi.fn> };
    service.load.mockReset().mockReturnValueOnce(first).mockReturnValueOnce(second);
    fixture.componentInstance.load();
    fixture.componentInstance.updatePeriod('all');
    second.next(projection);
    first.next({ ...projection, sponsors: { ...projection.sponsors, total: 99 } });
    expect(fixture.componentInstance.data()?.sponsors.total).toBe(1);
  });
});
