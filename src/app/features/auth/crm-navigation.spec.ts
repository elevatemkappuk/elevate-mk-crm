import { CRM_NAVIGATION } from './crm-navigation';

describe('CRM navigation', () => {
  it('consolidates Sponsor Management into one Operational entry', () => {
    const events = CRM_NAVIGATION.find(module => module.id === 'events');
    const operational = events?.children?.filter(item => item.group === 'Operational') ?? [];
    const labels = operational.map(item => item.label);

    expect(labels).toContain('Sponsor Management');
    expect(labels).not.toContain('Sponsor dashboard');
    expect(labels).not.toContain('Sponsors');
    expect(labels).not.toContain('Sponsorship arrangements');
    expect(labels).not.toContain('Historical recognition');
    expect(operational.filter(item => item.label === 'Sponsor Management')).toHaveLength(1);
  });
});
