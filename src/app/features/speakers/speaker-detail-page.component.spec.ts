import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ActivatedRoute } from '@angular/router';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { SpeakerDetailPageComponent } from './speaker-detail-page.component';

describe('SpeakerDetailPageComponent actions menu', () => {
  const speaker = { id: 1, first_name: 'Ada', last_name: 'Lovelace', professional_headline: 'Mathematician', job_title: 'Author', company_or_organisation: '', industry: null, areas_of_expertise: [], biography: '', linkedin_url: '', website_url: '', is_archived: false, privacy_restricted: false, revision: 1, event_assignment_count: 0, event_series_assignment_count: 0, photograph: null } as any;
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let capabilities: string[];

  beforeEach(async () => {
    capabilities = ['EVENTS_READ', 'EVENTS_EDIT', 'EVENTS_ARCHIVE'];
    service = {
      get: vi.fn(() => of(speaker)), assignments: vi.fn(() => of([])), activity: vi.fn(() => of({ results: [] })), privacyActivity: vi.fn(() => of({ results: [] })),
      photoPreviewUrl: vi.fn(() => ''), uploadPhoto: vi.fn(() => of({})), removePhoto: vi.fn(() => of({})), lifecycle: vi.fn(() => of({})), privacy: vi.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      imports: [SpeakerDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
        { provide: SpeakerService, useValue: service },
        { provide: StaffAccessService, useValue: { status: signal('ready'), hasCapability: (capability: string) => capabilities.includes(capability) } },
      ],
    }).compileComponents();
  });

  it('groups authorized photograph and lifecycle actions and removes menu helper text', () => {
    const fixture = TestBed.createComponent(SpeakerDetailPageComponent);
    fixture.detectChanges();

    const menu = fixture.nativeElement.querySelector('.actions-menu__panel') as HTMLElement;
    expect(menu.textContent).toContain('Add photograph');
    expect(menu.textContent).toContain('Archive speaker');
    expect(menu.querySelectorAll('section')).toHaveLength(2);
    expect(menu.querySelector('.actions-menu__help')).toBeNull();
    expect(menu.querySelectorAll('.action-icon')).toHaveLength(2);
  });

  it('does not render an empty Actions menu when no action capability is available', () => {
    capabilities = ['EVENTS_READ'];
    const fixture = TestBed.createComponent(SpeakerDetailPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('details.actions-menu')).toBeNull();
  });

  it('routes an upload failure retry to upload rather than preview recovery', () => {
    const fixture = TestBed.createComponent(SpeakerDetailPageComponent);
    const component = fixture.componentInstance;
    component.photoErrorKind.set('upload');
    const retryUpload = vi.spyOn(component, 'retryPhotoUpload');

    component.retryPhoto();

    expect(retryUpload).toHaveBeenCalledOnce();
  });

});
