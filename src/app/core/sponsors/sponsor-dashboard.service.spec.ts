import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { SponsorDashboardService } from './sponsor-dashboard.service';
import { SponsorsService } from './sponsors.service';

describe('SponsorDashboardService', () => {
  it('loads the supported Sponsor and arrangement projections with bounded dashboard queries', () => {
    const dashboard = vi.fn().mockReturnValue(of({ period: { key: 'selected_year', start_date: '2026-01-01', end_date: '2026-12-31', semantics: 'inclusive' }, sponsors: { total: 1, active: 1, archived: 0, classification_counts: [] }, arrangements: null, financial: null, fulfilment: null, expiry: null, overdue: null, non_financial: null, financial_data_available: false }));

    TestBed.configureTestingModule({
      providers: [
        SponsorDashboardService,
        { provide: SponsorsService, useValue: { dashboard } },
      ],
    });

    TestBed.inject(SponsorDashboardService).load({
      period: 'selected_year', year: 2026, start_date: '', end_date: '',
    }).subscribe();

    expect(dashboard).toHaveBeenCalledWith('selected_year', 2026, undefined, undefined);
  });
});
