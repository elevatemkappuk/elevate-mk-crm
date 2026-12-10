function formatter(timezone: string, dateStyle: 'full' | 'medium' = 'medium', timeStyle: 'short' | undefined = 'short'): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(undefined, { dateStyle, ...(timeStyle ? { timeStyle } : {}), timeZone: timezone });
}

function timeFormatter(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: timezone });
}

function zonedParts(value: Date, timezone: string): number[] {
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone }).formatToParts(value);
  return ['year', 'month', 'day', 'hour', 'minute'].map(type => Number(parts.find(part => part.type === type)?.value));
}

export function zonedIsoToLocalInput(value: string, timezone: string): string {
  const [year, month, day, hour, minute] = zonedParts(new Date(value), timezone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function localInputToZonedIso(value: string, timezone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const desired = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5])];
  let candidate = Date.UTC(desired[0], desired[1] - 1, desired[2], desired[3], desired[4]);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = zonedParts(new Date(candidate), timezone);
    const actualUtc = Date.UTC(actual[0], actual[1] - 1, actual[2], actual[3], actual[4]);
    candidate += Date.UTC(desired[0], desired[1] - 1, desired[2], desired[3], desired[4]) - actualUtc;
  }
  const confirmed = zonedParts(new Date(candidate), timezone);
  if (confirmed.some((part, index) => part !== desired[index])) return null;
  return new Date(candidate).toISOString();
}

export function zonedDateKey(value: string, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(new Date(value));
}

export function eventLocalDateRange(start: string, end: string, timezone: string): string[] {
  const first = zonedDateKey(start, timezone);
  const last = zonedDateKey(end, timezone);
  const dates: string[] = [];
  const cursor = new Date(`${first}T12:00:00Z`);
  const final = new Date(`${last}T12:00:00Z`).getTime();
  while (cursor.getTime() <= final && dates.length < 366) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function formatEventLocalDate(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function formatEventScheduleDateTime(value: string, timezone: string): string {
  return formatter(timezone).format(new Date(value));
}

export function formatEventScheduleRange(start: string, end: string | null, timezone: string): string {
  const startDate = formatter(timezone, 'medium', undefined).format(new Date(start));
  const startTime = timeFormatter(timezone).format(new Date(start));
  if (!end) return `${startDate}, ${startTime} – End time not set`;
  const endDate = formatter(timezone, 'medium', undefined).format(new Date(end));
  const endTime = timeFormatter(timezone).format(new Date(end));
  return zonedDateKey(start, timezone) === zonedDateKey(end, timezone)
    ? `${startDate}, ${startTime}–${endTime}`
    : `${startDate}, ${startTime} – ${endDate}, ${endTime}`;
}

export function formatAgendaStartBoundary(start: string, end: string | null, timezone: string): string | null {
  if (!end) return null;
  return `Start time must be on or after ${formatEventScheduleDateTime(start, timezone)} and before ${formatEventScheduleDateTime(end, timezone)}.`;
}
