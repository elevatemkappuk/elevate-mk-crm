import { SponsorBrandingSectionComponent } from './sponsor-branding-section.component';

describe('SponsorBrandingSectionComponent removal dialog', () => {
  const component = Object.create(SponsorBrandingSectionComponent.prototype) as SponsorBrandingSectionComponent;

  it('uses logo-specific staff copy and the trash action icon', () => {
    expect(component.removeDialogTitle()).toBe('Remove Sponsor logo?');
    expect(component.removeDialogMessage()).toBe("This will remove the Sponsor's current logo. Logos preserved for completed Events will remain unchanged.");
    expect(component.removeDialogIconPath()).toContain('M4 7h16');
    expect(component.removeDialogIconPath()).toContain('M9 7V4h6v3');
  });
});
