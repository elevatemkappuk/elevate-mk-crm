import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Sponsor, SponsorBranding } from '../../core/sponsors/sponsors.types';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ToastService } from '../../shared/ui/toast.service';
import { SponsorBrandingSectionComponent } from './sponsor-branding-section.component';

describe('SponsorBrandingSectionComponent', () => {
  let fixture: ComponentFixture<SponsorBrandingSectionComponent>;
  let service: { branding: ReturnType<typeof vi.fn> };

  const sponsor = { id: 7, revision: 3, is_archived: false } as Sponsor;
  const inactiveBranding = { id: 11, is_active: false, revision: 2 } as SponsorBranding;

  beforeEach(async () => {
    service = { branding: vi.fn().mockReturnValue(of([inactiveBranding])) };
    await TestBed.configureTestingModule({
      imports: [SponsorBrandingSectionComponent],
      providers: [
        { provide: SponsorsService, useValue: service },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SponsorBrandingSectionComponent);
    fixture.componentRef.setInput('sponsor', sponsor);
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
  });

  it('does not render inactive branding as the current logo', () => {
    expect(service.branding).toHaveBeenCalledWith(7, 'active');
    expect(fixture.componentInstance.items()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No logo uploaded.');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Historical branding');
  });
});
