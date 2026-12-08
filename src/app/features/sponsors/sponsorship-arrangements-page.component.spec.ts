import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { SponsorshipArrangementsPageComponent } from './sponsorship-arrangements-page.component';

describe('SponsorshipArrangementsPageComponent directory presentation', () => {
  let fixture: ComponentFixture<SponsorshipArrangementsPageComponent>;
  const arrangement = { id: 1, display_name: 'Example Sponsor', sponsor: { display_name: 'Example Sponsor', sponsor_type: 'ORGANIZATION' }, scope: 'EVENT', target: { type: 'EVENT', id: 10, name: 'Launch event' }, contribution_type: 'FINANCIAL', start_date: '2026-03-01', end_date: null, effective_status: 'ACTIVE' } as unknown as SponsorshipArrangement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SponsorshipArrangementsPageComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser: () => ({ staff_roles: ['CRM_MANAGER'] }) } },
        { provide: StaffAccessService, useValue: { hasCapability: () => true } },
        { provide: SponsorsService, useValue: { arrangements: () => of({ count: 1, next: null, previous: null, results: [arrangement] }) } },
        provideRouter([]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SponsorshipArrangementsPageComponent);
    fixture.detectChanges();
  });

  it('uses the backend effective status and friendly labels', () => {
    expect(fixture.componentInstance.statusLabel('ACTIVE')).toBe('Active');
    expect(fixture.componentInstance.scopeLabel('EVENT')).toBe('Event');
    expect(fixture.componentInstance.contributionLabel('FINANCIAL')).toBe('Financial');
  });

  it('shows an open-ended period without inventing an end date', () => {
    expect(fixture.componentInstance.periodLabel(arrangement)).toBe('1 Mar 2026 – Open-ended');
  });

  it('renders a clickable directory row without a separate view action', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('tr.staff-row--interactive')).not.toBeNull();
    expect(host.textContent).not.toContain('View');
  });

  it('renders Add arrangement as an active router link', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a.crm-button');
    expect(link?.getAttribute('href')).toBe('/sponsorship-arrangements/new');
  });
});
