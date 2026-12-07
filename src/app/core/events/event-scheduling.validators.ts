import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const eventScheduleRangeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const start = control.get('start_at')?.value as string | null | undefined;
  const end = control.get('end_at')?.value as string | null | undefined;
  if (!start || !end) return null;
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null;
  return endDate > startDate ? null : { eventDateRange: 'The end date and time must be later than the start date and time.' };
};

