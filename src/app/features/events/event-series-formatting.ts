export interface SeriesDateTimeDisplay {
  date: string;
  time: string;
}

export interface SeriesOccurrencePeriodDisplay {
  date: string;
  time: string;
}

const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
const timeOptions: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true };

export function formatSeriesDateTime(value: string | null | undefined, timezone: string | null | undefined): SeriesDateTimeDisplay | null {
  if (!value?.trim()) return null;
  const local = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  try {
    const date = local ? new Date(Date.UTC(Number(local[1]), Number(local[2]) - 1, Number(local[3]), Number(local[4]), Number(local[5]), Number(local[6] || 0))) : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options = local ? { timeZone: 'UTC' } : (timezone ? { timeZone: timezone } : {});
    const dateText = new Intl.DateTimeFormat('en-GB', { ...dateOptions, ...options }).format(date);
    const timeText = new Intl.DateTimeFormat('en-GB', { ...timeOptions, ...options }).format(date).replace(/\b(am|pm)\b/i, value => value.toUpperCase());
    return { date: dateText, time: timeText };
  } catch {
    return null;
  }
}

export function formatSeriesGenerationBoundary(value: string | null | undefined, timezone: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const local = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  try {
    const date = local ? new Date(Date.UTC(Number(local[1]), Number(local[2]) - 1, Number(local[3]), Number(local[4]), Number(local[5]), Number(local[6] || 0))) : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options = local ? { timeZone: 'UTC' } : (timezone ? { timeZone: timezone } : {});
    const dateText = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', ...options }).format(date);
    const timeText = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...options }).format(date);
    return timeText === '23:59' ? `Until ${dateText}` : `Until ${dateText}, ${timeText}`;
  } catch {
    return null;
  }
}

export function formatSeriesRecurrence(interval: number | null | undefined, frequency: string | null | undefined): string {
  const count = Number.isFinite(interval) && Number(interval) > 0 ? Number(interval) : 1;
  const unit = frequency === 'MONTHLY' ? 'month' : frequency === 'ANNUALLY' ? 'year' : 'week';
  return count === 1 ? `Every ${unit}` : `Every ${count} ${unit}s`;
}

export function formatSeriesDuration(minutes: number | null | undefined): string {
  const total = Number(minutes);
  if (!Number.isFinite(total) || total < 0) return 'Not set';
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  if (!hours) return `${remainder} minute${remainder === 1 ? '' : 's'}`;
  if (!remainder) return `${hours} hour${hours === 1 ? '' : 's'}`;
  return `${hours} hour${hours === 1 ? '' : 's'} ${remainder} minute${remainder === 1 ? '' : 's'}`;
}

function occurrenceEndpoint(value: string, timezone: string | null | undefined): { date: string; time: string; zone: string } | null {
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const options = timezone ? { timeZone: timezone } : {};
    const dateText = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...options }).format(date);
    const timeParts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short', ...options }).formatToParts(date);
    const time = timeParts.filter(part => part.type === 'hour' || part.type === 'minute').map(part => part.value).join(':');
    const zone = timeParts.find(part => part.type === 'timeZoneName')?.value ?? '';
    return { date: dateText, time, zone };
  } catch {
    return null;
  }
}

export function formatSeriesOccurrencePeriod(start: string | null | undefined, end: string | null | undefined, timezone: string | null | undefined): SeriesOccurrencePeriodDisplay | null {
  if (!start?.trim() || !end?.trim()) return null;
  const first = occurrenceEndpoint(start, timezone);
  const last = occurrenceEndpoint(end, timezone);
  if (!first || !last) return null;
  const firstTime = [first.time, first.zone].filter(Boolean).join(' ');
  const lastTime = [last.time, last.zone].filter(Boolean).join(' ');
  return {
    date: first.date === last.date ? first.date : `${first.date} – ${last.date}`,
    time: first.zone && first.zone === last.zone ? `${first.time}–${last.time} ${first.zone}` : `${firstTime}–${lastTime}`,
  };
}
