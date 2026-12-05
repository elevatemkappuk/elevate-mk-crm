import { venueActivityTimeline } from './venue-activity-presentation';

describe('venueActivityTimeline', () => {
  it('projects a contextual photograph activity entry without exposing the actor identifier', () => {
    const result = venueActivityTimeline({
      id: 1, action: 'PHOTO_UPLOADED', occurred_at: '2026-01-01T10:00:00Z', actor_id: 42,
      metadata: { fields: ['title'], outcome: 'SUCCEEDED' }, changes: { title: { changed: true } },
    });

    expect(result.title).toBe('Photograph uploaded');
    expect(result.actor).toBe('Staff member');
    expect(result.outcome).toBeNull();
    expect(result.changes?.[0]).toEqual({ label: 'Title', to: 'Updated' });
    expect(result.icon_path).toContain('M4 5h16v14H4z');
  });

  it('uses lifecycle and removal presentation for venue changes', () => {
    expect(venueActivityTimeline({ id: 2, action: 'VENUE_ARCHIVED', occurred_at: '2026-01-01T10:00:00Z' }).tone).toBe('danger');
    expect(venueActivityTimeline({ id: 3, action: 'PHOTO_REMOVED', occurred_at: '2026-01-01T10:00:00Z' }).title).toBe('Photograph removed');
  });

  it('provides a safe fallback for unknown actions and unsuccessful outcomes', () => {
    const result = venueActivityTimeline({ id: 4, action: 'NEW_INTERNAL_OPERATION', occurred_at: '2026-01-01T10:00:00Z', metadata: { outcome: 'DENIED' } });
    expect(result.title).toBe('New internal operation');
    expect(result.outcome).toBe('Denied');
    expect(result.icon_path).toContain('M12 3a9 9 0 1 0 9 9');
    expect(result.actor).toBe('System activity');
  });
});
