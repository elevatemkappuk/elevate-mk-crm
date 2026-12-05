import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from '../../core/http/api-config';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsPageComponent } from './events-page.component';

describe('EventsPageComponent', () => {
  let fixture: ComponentFixture<EventsPageComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventsPageComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl: 'http://localhost:8000/api/v1' } }, { provide: Router, useValue: { navigate: vi.fn(() => Promise.resolve(true)) } }, { provide: StaffAccessService, useValue: { status: () => 'ready', hasCapability: () => true } }] }).compileComponents();
    fixture = TestBed.createComponent(EventsPageComponent);
  });
  it('creates', () => expect(fixture.componentInstance).toBeTruthy());
  it('uses the shared full-width workspace layout', () => {
    expect(fixture.nativeElement.querySelector('.crm-page')?.classList.contains('crm-page--workspace')).toBe(true);
  });
  it('counts secondary filters without changing ordering or page-size semantics', () => {
    const page = fixture.componentInstance;
    page.query.set({ ...page.query(), format: 'ONLINE', visibility: 'PUBLIC', from_date: '2026-12-01', to_date: '', category: null, series: null });
    expect(page.activeFilterCount()).toBe(3);
    expect(page.formatLabel('ONLINE')).toBe('Online');
    expect(page.visibilityLabel('MEMBERS_ONLY')).toBe('Members only');
  });
  it('labels the implemented date ordering accurately', () => {
    const page = fixture.componentInstance;
    expect(page.orderingOptions.find(option => option.label === 'Upcoming first')?.value).toBe('start_at');
    expect(page.orderingOptions.find(option => option.label === 'Latest first')?.value).toBe('-start_at');
  });
  it('only exposes clear filters when a filter is active', () => {
    const page = fixture.componentInstance;
    expect(page.hasActiveFilters()).toBe(false);
    page.query.set({ ...page.query(), q: 'leadership' });
    expect(page.hasActiveFilters()).toBe(true);
  });
});
