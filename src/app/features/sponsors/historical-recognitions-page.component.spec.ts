import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ToastService } from '../../shared/ui/toast.service';
import { HistoricalRecognitionsPageComponent } from './historical-recognitions-page.component';

describe('HistoricalRecognitionsPageComponent', () => {
  let fixture: ComponentFixture<HistoricalRecognitionsPageComponent>;
  let component: HistoricalRecognitionsPageComponent;
  let historicalRecognitions: ReturnType<typeof vi.fn>;
  const access = { status: signal<'ready'>('ready'), hasCapability: vi.fn().mockReturnValue(true) };
  const user = { id: 1, staff_roles: ['CRM_VIEWER'] };

  beforeEach(async () => {
    historicalRecognitions = vi.fn().mockReturnValue(of({ count: 0, next: null, previous: null, results: [] }));
    await TestBed.configureTestingModule({
      imports: [HistoricalRecognitionsPageComponent],
      providers: [
        provideRouter([]),
        { provide: StaffAccessService, useValue: access },
        { provide: AuthService, useValue: { currentUser: signal(user) } },
        { provide: SponsorsService, useValue: { historicalRecognitions } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HistoricalRecognitionsPageComponent);
    component = fixture.componentInstance;
  });

  it('loads immediately when access is already ready and renders the empty state', () => {
    fixture.detectChanges();

    expect(historicalRecognitions).toHaveBeenCalledTimes(1);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No historical recognition records were returned.');
  });

  it('clears loading and exposes a retryable error when the request fails', () => {
    historicalRecognitions.mockReturnValue(throwError(() => ({ status: 500 })));
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('Historical recognition could not be loaded.');
    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Retry');
  });
});
