import { buildSponsorCreatePayload, buildSponsorUpdatePayload } from './sponsor-payload';
import { Sponsor, SponsorDraft } from './sponsors.types';

describe('Sponsor payload helpers', () => {
  const draft: SponsorDraft = {
    sponsor_type: 'ORGANIZATION', first_name: '', last_name: '', organization_name: 'Acme', website_url: '', linkedin_url: 'https://www.linkedin.com/company/acme', description: '', industry: '', location: '',
    individual_email: '', individual_phone: '', organization_contact_email: '', organization_contact_phone: '', organization_representative_name: '', organization_representative_job_title: '', organization_representative_email: '', organization_representative_phone: '',
  };

  it('includes the backend-supported LinkedIn field in create payloads', () => {
    expect(buildSponsorCreatePayload(draft).linkedin_url).toBe('https://www.linkedin.com/company/acme');
  });

  it('includes only changed LinkedIn data in revision-protected updates', () => {
    const current = { ...draft, linkedin_url: '' } as Sponsor;
    expect(buildSponsorUpdatePayload(draft, current)).toEqual({ linkedin_url: 'https://www.linkedin.com/company/acme' });
  });
});
