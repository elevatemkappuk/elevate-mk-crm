import { Sponsor, SponsorDraft, SponsorWriteField, SponsorWritePayload } from './sponsors.types';

export const SPONSOR_WRITE_FIELDS: readonly SponsorWriteField[] = [
  'sponsor_type', 'first_name', 'last_name', 'organization_name', 'website_url', 'linkedin_url',
  'description', 'industry', 'location', 'individual_email', 'individual_phone',
  'organization_contact_email', 'organization_contact_phone', 'organization_representative_name',
  'organization_representative_job_title', 'organization_representative_email',
  'organization_representative_phone',
];

export function sponsorDraftFromRecord(sponsor: Sponsor): SponsorDraft {
  return Object.fromEntries(SPONSOR_WRITE_FIELDS.map(field => [field, sponsor[field] ?? ''])) as SponsorDraft;
}

export function buildSponsorCreatePayload(draft: SponsorDraft): SponsorWritePayload {
  return allowlistedPayload(draft);
}

export function buildSponsorUpdatePayload(draft: SponsorDraft, current: Sponsor): SponsorWritePayload {
  const payload: SponsorWritePayload = {};
  for (const field of SPONSOR_WRITE_FIELDS) {
    if (draft[field] !== (current[field] ?? '')) {
      if (field === 'sponsor_type') payload.sponsor_type = draft.sponsor_type;
      else payload[field] = draft[field] ?? '';
    }
  }
  return payload;
}

function allowlistedPayload(draft: SponsorDraft): SponsorWritePayload {
  const payload: SponsorWritePayload = {};
  for (const field of SPONSOR_WRITE_FIELDS) {
    const value = draft[field];
    if (field === 'sponsor_type') payload.sponsor_type = value as Sponsor['sponsor_type'];
    else payload[field] = value ?? '';
  }
  return payload;
}

