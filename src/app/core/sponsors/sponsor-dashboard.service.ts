import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { SponsorsService } from './sponsors.service';
import { SponsorDashboardData, SponsorDashboardFilters } from './sponsor-dashboard.types';

@Injectable({ providedIn: 'root' })
export class SponsorDashboardService {
  private readonly sponsors = inject(SponsorsService);

  load(filters: SponsorDashboardFilters): Observable<SponsorDashboardData> {
    return this.sponsors.dashboard(filters.period, filters.period === 'selected_year' ? filters.year ?? undefined : undefined, filters.period === 'custom' ? filters.start_date : undefined, filters.period === 'custom' ? filters.end_date : undefined);
  }
}
