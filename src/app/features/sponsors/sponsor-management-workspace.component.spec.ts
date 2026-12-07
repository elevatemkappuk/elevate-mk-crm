import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { SponsorManagementWorkspaceComponent } from './sponsor-management-workspace.component';

@Component({ template: '' })
class DummyRouteComponent {}

describe('SponsorManagementWorkspaceComponent', () => {
  let fixture: ComponentFixture<SponsorManagementWorkspaceComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SponsorManagementWorkspaceComponent],
      providers: [provideRouter([
        { path: 'sponsors/dashboard', component: DummyRouteComponent },
        { path: 'sponsors', component: DummyRouteComponent },
        { path: 'sponsors/:id', component: DummyRouteComponent },
        { path: 'sponsorship-arrangements', component: DummyRouteComponent },
        { path: 'historical-sponsor-recognitions', component: DummyRouteComponent },
      ])],
    }).compileComponents();
    router = TestBed.inject(Router);
    await router.navigateByUrl('/sponsors/dashboard');
    fixture = TestBed.createComponent(SponsorManagementWorkspaceComponent);
    fixture.detectChanges();
  });

  it('renders the shared heading and four routing-derived tabs', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent).toContain('Sponsor Management');
    expect(host.textContent).toContain('Manage sponsors, sponsorship arrangements and recognition.');
    expect(Array.from(host.querySelectorAll('.staff-tabs a')).map(link => link.textContent?.trim())).toEqual([
      'Dashboard', 'Sponsors', 'Sponsorship arrangements', 'Historical recognition',
    ]);
    expect(host.querySelector('.staff-tabs a[aria-current="page"]')?.textContent).toContain('Dashboard');
  });
});
