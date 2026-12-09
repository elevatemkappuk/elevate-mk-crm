import { SponsorDetailPageComponent } from './sponsor-detail-page.component';

describe('SponsorDetailPageComponent arrangement presentation', () => {
  const component = Object.create(SponsorDetailPageComponent.prototype) as SponsorDetailPageComponent;

  it('formats authorised financial values and friendly arrangement statuses', () => {
    const arrangement = { contribution_type: 'FINANCIAL', agreed_amount: '1250000', is_private_projection: true, effective_status: 'ACTIVE', scope: 'EVENT', target: { name: 'Launch Event' } } as any;

    expect(component.arrangementAmount(arrangement)).toBe('£1,250,000.00');
    expect(component.arrangementStatusLabel(arrangement.effective_status)).toBe('Active');
    expect(component.arrangementStatusTone(arrangement.effective_status)).toBe('success');
    expect(component.arrangementTargetLabel(arrangement)).toBe('Launch Event');
  });

  it('keeps organisation-wide arrangements private-safe and uses the neutral draft presentation', () => {
    const arrangement = { contribution_type: 'NON_FINANCIAL', agreed_amount: null, is_private_projection: false, effective_status: 'DRAFT', scope: 'ORGANIZATION_WIDE', target: { name: '' } } as any;

    expect(component.arrangementAmount(arrangement)).toBe('Not applicable');
    expect(component.arrangementTargetLabel(arrangement)).toBe('Organisation-wide');
    expect(component.arrangementStatusLabel(arrangement.effective_status)).toBe('Draft');
    expect(component.arrangementStatusTone(arrangement.effective_status)).toBe('info');
  });

  it('only permits new arrangements for active Sponsors', () => {
    (component as any).canManage = () => true;
    (component as any).sponsor = () => ({ is_archived: false });
    expect(component.canCreateArrangement()).toBe(true);
    (component as any).sponsor = () => ({ is_archived: true });
    expect(component.canCreateArrangement()).toBe(false);
  });

  it('provides archive-specific compact confirmation content and icon', () => {
    const sponsor = { display_name: 'Example Sponsor', sponsor_type: 'ORGANIZATION', location: 'London', is_archived: false } as any;
    (component as any).sponsor = () => sponsor;
    (component as any).lifecycleAction = () => 'archive';
    (component as any).branding = () => null;
    (component as any).brandingFailed = () => false;
    (component as any).initials = () => 'ES';

    expect(component.lifecycleReasonLabel()).toBe('Reason for archival');
    expect(component.lifecycleReasonPlaceholder()).toBe('Explain why this Sponsor is being archived.');
    expect(component.lifecycleMessage()).toContain('new arrangements');
    expect(component.lifecycleCompactContext()).toEqual(expect.objectContaining({ primary: 'Example Sponsor', secondary: 'Organisation · London', detail: '', status: 'Active', avatarInitials: 'ES' }));
    expect(component.lifecycleActionIconPath()).toContain('M3 7h18');
  });

  it('provides restoration-specific wording, status and icon', () => {
    const sponsor = { display_name: 'Example Sponsor', sponsor_type: 'INDIVIDUAL', location: 'Manchester', is_archived: true } as any;
    (component as any).sponsor = () => sponsor;
    (component as any).lifecycleAction = () => 'restore';
    (component as any).branding = () => null;
    (component as any).brandingFailed = () => false;
    (component as any).initials = () => 'ES';

    expect(component.lifecycleReasonLabel()).toBe('Reason for restoration');
    expect(component.lifecycleMessage()).toContain('does not reactivate terminated or cancelled sponsorship arrangements');
    expect(component.lifecycleCompactContext()).toEqual(expect.objectContaining({ secondary: 'Individual · Manchester', detail: '', status: 'Archived', statusTone: 'muted' }));
    expect(component.lifecycleActionIconPath()).toContain('M12 3v8');
  });
});
