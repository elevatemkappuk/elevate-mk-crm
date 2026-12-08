import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { canManagePeople } from '../../core/auth/auth-access';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorClassification, SponsorDirectoryQuery, SponsorOrdering, SponsorPageSize, SponsorType } from '../../core/sponsors/sponsors.types';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { SponsorWritePageComponent } from './sponsor-write-page.component';

const DEFAULT_QUERY: SponsorDirectoryQuery = {
  q: '', sponsor_type: '', classification: '', lifecycle: 'active', ordering: 'name', page: 1, page_size: 25,
};

@Component({
  selector: 'app-sponsors-page',
  imports: [CommonModule, RouterLink, StatusBadgeComponent, SponsorWritePageComponent],
  templateUrl: './sponsors-page.component.html',
  styleUrl: './sponsors-page.component.css',
})
export class SponsorsPageComponent {
  private readonly sponsors = inject(SponsorsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly query = signal<SponsorDirectoryQuery>({ ...DEFAULT_QUERY });
  readonly response = signal<{ count: number; next: string | null; previous: string | null; results: Sponsor[] } | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly canManage = computed(() => canManagePeople(this.auth.currentUser()));
  readonly pageSizes: SponsorPageSize[] = [25, 50, 100];
  readonly classifications: { label: string; value: SponsorClassification | '' }[] = [
    { label: 'All classifications', value: '' }, { label: 'Current', value: 'CURRENT' },
    { label: 'Upcoming', value: 'UPCOMING' }, { label: 'Former', value: 'FORMER' }, { label: 'Prospective', value: 'PROSPECTIVE' },
  ];
  readonly orderings: { label: string; value: SponsorOrdering }[] = [
    { label: 'Name A-Z', value: 'name' }, { label: 'Name Z-A', value: '-name' },
    { label: 'Newest created', value: '-created' }, { label: 'Oldest created', value: 'created' },
  ];
  readonly classificationTones: Record<SponsorClassification, StatusBadgeTone> = { CURRENT: 'success', UPCOMING: 'info', FORMER: 'warning', PROSPECTIVE: 'neutral' };
  readonly writeDrawerOpen = signal(false);
  readonly editingId = signal<number | null>(null);

  constructor() { this.load(); }

  load(): void {
    this.loading.set(true); this.errorMessage.set(null);
    this.sponsors.list(this.query()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.response.set(response); this.loading.set(false); },
      error: (error: HttpErrorResponse) => {
        this.response.set(null); this.loading.set(false);
        this.errorMessage.set(error.status >= 500 ? 'Sponsors could not be loaded right now.' : 'Sponsors could not be loaded for this request.');
      },
    });
  }

  updateQuery(change: Partial<SponsorDirectoryQuery>): void {
    this.query.update(value => ({ ...value, ...change, page: change.page ?? 1 }));
    this.load();
  }

  submitSearch(): void { this.updateQuery({ page: 1 }); }
  clearSearch(): void { this.updateQuery({ q: '', page: 1 }); }
  goToPage(page: number): void { if (page > 0 && page !== this.query().page) this.updateQuery({ page }); }
  totalPages(): number { const result = this.response(); return result ? Math.max(1, Math.ceil(result.count / this.query().page_size)) : 1; }
  displayName(sponsor: Sponsor): string { return sponsor.display_name || sponsor.organization_name || `${sponsor.first_name} ${sponsor.last_name}`.trim(); }
  classificationLabel(value: SponsorClassification): string { return value[0] + value.slice(1).toLowerCase(); }
  parsePageSize(value: string): SponsorPageSize { return Number(value) as SponsorPageSize; }
  openCreate(): void { this.editingId.set(null); this.writeDrawerOpen.set(true); }
  openEdit(id: number): void { this.editingId.set(id); this.writeDrawerOpen.set(true); }
  closeWriteDrawer(): void { this.writeDrawerOpen.set(false); this.editingId.set(null); }
}

