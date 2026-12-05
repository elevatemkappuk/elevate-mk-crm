import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { API_CONFIG } from '../../core/http/api-config';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { VenuesPageComponent } from './venues-page.component';

describe('VenuesPageComponent', () => {
  let fixture: ComponentFixture<VenuesPageComponent>;
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [VenuesPageComponent], providers: [provideRouter([]), provideHttpClient(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }, { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } }] }).compileComponents(); fixture = TestBed.createComponent(VenuesPageComponent); });
  it('renders the venue directory heading', () => { expect(fixture.nativeElement.textContent).toContain('Venues'); });
  it('uses the shared full-width workspace layout', () => { expect(fixture.nativeElement.querySelector('.crm-page')?.classList.contains('crm-page--workspace')).toBe(true); });
  it('uses user-facing Status labels and correct singular/plural counts', () => {
    const page = fixture.componentInstance;
    expect(page.statusLabel('ACTIVE')).toBe('Active');
    expect(page.statusLabel('INACTIVE')).toBe('Inactive');
    expect(page.statusLabel('ARCHIVED')).toBe('Archived');
    page.response.set({ count: 1, next: null, previous: null, results: [] });
    expect(page.countLabel()).toBe('1 venue');
    page.response.set({ count: 2, next: null, previous: null, results: [] });
    expect(page.countLabel()).toBe('2 venues');
  });
  it('counts non-default status and advanced filters without changing the backend query names', () => {
    const page = fixture.componentInstance;
    expect(page.activeFilterCount()).toBe(0);
    page.query.set({ ...page.query(), lifecycle: 'ARCHIVED', facility: 'parking' });
    expect(page.activeFilterCount()).toBe(2);
  });
});
