import { PersonListItem, PersonWriteFields, UpdatePersonRequest } from './people.types';

const PERSON_EDITABLE_FIELDS = ['first_name', 'last_name', 'primary_email', 'mobile', 'location', 'age_range', 'gender'] as const satisfies readonly (keyof PersonWriteFields)[];

export function buildPersonUpdatePayload(submission: PersonWriteFields, baseline: Pick<PersonListItem, typeof PERSON_EDITABLE_FIELDS[number]>): UpdatePersonRequest {
  const changed: UpdatePersonRequest = {};
  PERSON_EDITABLE_FIELDS.forEach(field => {
    if (!Object.prototype.hasOwnProperty.call(submission, field)) return;
    const current = submission[field];
    if (normalizePersonValue(current) !== normalizePersonValue(baseline[field])) Object.assign(changed, { [field]: current });
  });
  return changed;
}

function normalizePersonValue(value: string | null | undefined): string {
  return value?.trim() ?? '';
}
