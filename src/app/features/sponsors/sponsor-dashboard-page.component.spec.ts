import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
        provideRouter([]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SponsorDashboardPageComponent);
    fixture.detectChanges();
  });

  it('fails closed when Sponsor read capability is absent', () => {
    access.hasCapability.mockReturnValue(false);
    fixture.componentInstance.load();
    expect(fixture.componentInstance.error()).toBe('Sponsor dashboard access is no longer available.');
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

  it('hides nullable private sections instead of rendering zero values', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sponsorship overview');
    expect(text).not.toContain('Financial overview');
    expect(text).not.toContain('Arrangement status');
    expect(text).not.toContain('Contributions');
    expect(text).not.toContain('Elevate commitments');
    expect((fixture.nativeElement as HTMLElement).querySelector('a[routerlink="/sponsors"]')).not.toBeNull();
  });

  it('renders classification directory links and private summaries from the DTO', () => {
    fixture.componentInstance.data.set({
      ...projection,
      sponsors: {
        total: 4,
        active: 4,
        archived: 0,
        classification_counts: [
          { value: 'CURRENT', count: 1 }, { value: 'UPCOMING', count: 1 },
          { value: 'PROSPECTIVE', count: 1 }, { value: 'FORMER', count: 1 },
        ],
      },
      arrangements: {
        total: 2,
        by_status: [{ value: 'CONFIRMED', count: 2 }],
        by_scope: [{ value: 'EVENT', count: 2 }],
        by_contribution_type: [],
      },
      financial: { arrangement_count: 2, agreed_amount: '100.00', received_amount: '25.00', outstanding_amount: '75.00' },
      fulfilment: {
        contributions: [{ value: 'AGREED', count: 1 }],
        elevate_commitments: [{ value: 'AGREED', count: 1 }],
        contribution_estimated_value_gbp: '50.00',
        commitment_estimated_value_gbp: '20.00',
      },
      expiry: { within_30_days: 1, agreed_amount: '100.00' },
      overdue: { balance_count: 1, balance_amount: '75.00', commitment_count: 1, commitment_estimated_value_gbp: '20.00' },
      non_financial: { arrangement_count: 1, contribution_count: 1, by_status: [{ value: 'AGREED', count: 1 }], estimated_value_gbp: '50.00' },
      financial_data_available: true,
    });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Financial overview');
    expect(host.textContent).toContain('Requires attention');
    expect(host.textContent).toContain('Agreements expiring within 30 days');
    expect(host.textContent).toContain('Overdue financial balances');
    expect(host.textContent).toContain('Overdue Elevate commitments');
    expect(host.textContent).not.toContain('Overdue fulfilment');
    expect(host.querySelectorAll('.attention-card')).toHaveLength(3);
    expect(host.textContent).toContain('£75.00');
    expect(host.textContent).toContain('£20.00');
    expect(host.textContent).toContain('Elevate commitments');
    expect(host.querySelector('a[href="/sponsors?classification=CURRENT"]')).not.toBeNull();
    const classificationIcons = Array.from(host.querySelectorAll('.classification-card__icon'));
    expect(classificationIcons).toHaveLength(4);
    expect(classificationIcons.every(icon => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(host.textContent).toContain('£100.00');
  });
});
