import { EventRecord, EventSeries, LocationDetails } from '../../core/events/events.types';

export type EventOverviewRecord = EventRecord | EventSeries;

type SnapshotValue = Record<string, unknown>;

const detailsOf = (item: EventOverviewRecord): LocationDetails => item.location_details ?? {};

const snapshotOf = (item: EventOverviewRecord): SnapshotValue => item.venue_snapshot && typeof item.venue_snapshot === 'object'
  ? item.venue_snapshot
  : {};

const nested = (value: unknown): SnapshotValue => value && typeof value === 'object' ? value as SnapshotValue : {};

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export function overviewLocationName(item: EventOverviewRecord): string {
  return text(detailsOf(item).display_name) || text('location_name' in item ? item.location_name : '') || text(snapshotOf(item)['display_name']);
}

export function overviewVenueName(item: EventOverviewRecord): string {
  const venue = nested(snapshotOf(item)['venue']);
  return text('venue_name' in item ? item.venue_name : '') || text(venue['name']);
}

export function overviewSpaceName(item: EventOverviewRecord): string {
  const space = nested(snapshotOf(item)['space']);
  return text(item.venue_space_name) || text(space['name']);
}

export function overviewAddress(item: EventOverviewRecord): string {
  const snapshot = snapshotOf(item);
  const details = detailsOf(item);
  const values = [
    text(snapshot['address_line_1']) || text(details.address_line_1),
    text(snapshot['address_line_2']) || text(details.address_line_2),
    text(snapshot['town']) || text(details.town),
    text(snapshot['region']) || text(details.region),
    text(snapshot['postcode']) || text(details.postcode),
    countryName(text(snapshot['country_code']) || text(details.country_code)),
  ];
  return values.filter(Boolean).join(', ');
}

export function overviewAddressLines(item: EventOverviewRecord): string[] {
  const snapshot = snapshotOf(item);
  const details = detailsOf(item);
  const first = [text(snapshot['address_line_1']) || text(details.address_line_1), text(snapshot['address_line_2']) || text(details.address_line_2)].filter(Boolean).join(', ');
  const second = [text(snapshot['town']) || text(details.town), text(snapshot['region']) || text(details.region), text(snapshot['postcode']) || text(details.postcode)].filter(Boolean).join(', ');
  const country = countryName(text(snapshot['country_code']) || text(details.country_code));
  return [first, second, country].filter(Boolean);
}

export function overviewArrivalInstructions(item: EventOverviewRecord): string {
  const snapshot = snapshotOf(item);
  const details = detailsOf(item);
  return text(snapshot['arrival_instructions']) || text(snapshot['directions']) || text(details.arrival_instructions) || text(details.directions);
}

export function overviewVenueId(item: EventOverviewRecord): number | null {
  return typeof item.venue === 'number' ? item.venue : null;
}

export function overviewSpaceId(item: EventOverviewRecord): number | null {
  return typeof item.venue_space === 'number' ? item.venue_space : null;
}

export function overviewLocationLabel(item: EventOverviewRecord): string {
  if (item.format === 'ONLINE') return 'Online';
  if (item.location_source === 'LEGACY_UNSTRUCTURED') return 'Historical location';
  if (item.location_source === 'ONE_OFF_STRUCTURED') return 'One-off location';
  return 'In person';
}

/** Returns whether the record contains a saved location that can have freshness checked. */
export function hasSavedLocation(item: EventOverviewRecord): boolean {
  if (item.location_source === 'REUSABLE_VENUE') {
    return overviewVenueId(item) !== null || overviewSpaceId(item) !== null || !!overviewVenueName(item);
  }
  if (item.location_source === 'ONE_OFF_STRUCTURED' || item.location_source === 'LEGACY_UNSTRUCTURED') {
    return !!overviewLocationName(item) || overviewAddressLines(item).length > 0;
  }
  if (item.location_source === 'ONLINE') {
    return !!item.online_platform?.trim() || !!item.online_join_url?.trim();
  }
  return !!overviewLocationName(item) || overviewAddressLines(item).length > 0;
}

export function overviewCountry(item: EventOverviewRecord): string {
  const snapshot = snapshotOf(item);
  return countryName(text(snapshot['country_code']) || text(detailsOf(item).country_code));
}

export function countryName(code: string): string {
  const names: Record<string, string> = { GB: 'United Kingdom', IE: 'Ireland', US: 'United States', CA: 'Canada', AU: 'Australia', FR: 'France', DE: 'Germany', ES: 'Spain', IT: 'Italy', NL: 'Netherlands', ZA: 'South Africa' };
  return names[code.toUpperCase()] || code;
}

export function eventDuration(start: string, end: string | null): string {
  if (!end) return '';
  const minutes = Math.round((Date.parse(end) - Date.parse(start)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} hour${hours === 1 ? '' : 's'}` : '', remainder ? `${remainder} minute${remainder === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ');
}

export function recurrenceDescription(series: EventSeries): string {
  try {
    const rule = JSON.parse(series.recurrence_rule) as { frequency?: string; interval?: number; byweekday?: string[] };
    const frequency = rule.frequency === 'ANNUALLY' ? 'year' : rule.frequency === 'MONTHLY' ? 'month' : 'week';
    const interval = rule.interval || 1;
    const dayNames: Record<string, string> = { MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday', SA: 'Saturday', SU: 'Sunday' };
    const days = Array.isArray(rule.byweekday) && rule.byweekday.length ? ` on ${rule.byweekday.map(day => dayNames[day] || day).join(', ')}` : '';
    return `Every ${interval} ${frequency}${interval === 1 ? '' : 's'}${days}`;
  } catch {
    return 'Recurrence rule unavailable';
  }
}
