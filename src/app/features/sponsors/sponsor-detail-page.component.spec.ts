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
});
