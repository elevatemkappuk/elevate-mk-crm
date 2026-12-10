export type SponsorDashboardPeriod = 'current_year' | 'selected_year' | 'custom' | 'all';

export interface SponsorDashboardFilters {
  period: SponsorDashboardPeriod;
  year: number | null;
  start_date: string;
  end_date: string;
}

export interface SponsorDashboardPeriodProjection {
  key: SponsorDashboardPeriod;
  start_date: string | null;
  end_date: string | null;
  semantics: string;
}

export interface SponsorDashboardCountItem { value: string; count: number; }

export interface SponsorDashboardData {
  period: SponsorDashboardPeriodProjection;
  sponsors: { total: number; active: number; archived: number; classification_counts: SponsorDashboardCountItem[] | null };
  arrangements: { total: number; by_status: SponsorDashboardCountItem[]; by_scope: SponsorDashboardCountItem[]; by_contribution_type: SponsorDashboardCountItem[] } | null;
  financial: { arrangement_count: number; agreed_amount: string; received_amount: string; outstanding_amount: string } | null;
  fulfilment: { contributions: SponsorDashboardCountItem[]; elevate_commitments: SponsorDashboardCountItem[]; contribution_estimated_value_gbp: string; commitment_estimated_value_gbp: string } | null;
  expiry: { within_30_days: number; agreed_amount: string } | null;
  overdue: { balance_count: number; balance_amount: string; commitment_count: number; commitment_estimated_value_gbp: string } | null;
  non_financial: { arrangement_count: number; contribution_count: number; by_status: SponsorDashboardCountItem[]; estimated_value_gbp: string } | null;
  financial_data_available: boolean;
}
