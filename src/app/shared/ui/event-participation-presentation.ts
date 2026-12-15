const EVENT_PARTICIPATION_SOURCE_LABELS: Record<string, string> = {
  NATIVE: 'Community',
  STAFF: 'Staff',
  EXTERNAL: 'External',
  EVENTBRITE: 'Eventbrite',
};

export function eventParticipationSourceLabel(value: string | null | undefined): string {
  if (!value) return 'Historical';
  return EVENT_PARTICIPATION_SOURCE_LABELS[value] ?? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
}
