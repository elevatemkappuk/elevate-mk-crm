import { canDispatchSpaceLifecycle } from './space-row-actions';
import { VenueSpace } from '../../core/venues/venue.types';

const space = (lifecycle_state: VenueSpace['lifecycle_state']): VenueSpace => ({ id: 1, venue: 1, name: 'Hall', lifecycle_state, is_active: lifecycle_state !== 'ARCHIVED' });

describe('Space row lifecycle actions', () => {
  it('allows ordinary management only for non-archived spaces under a non-archived venue', () => {
    expect(canDispatchSpaceLifecycle(space('ACTIVE'), 'ACTIVE', 'deactivate', true, false, false)).toBe(true);
    expect(canDispatchSpaceLifecycle(space('ACTIVE'), 'ARCHIVED', 'deactivate', true, false, false)).toBe(false);
    expect(canDispatchSpaceLifecycle(space('ARCHIVED'), 'ACTIVE', 'restore', false, false, true)).toBe(true);
  });

  it('requires the matching archive or restore capability', () => {
    expect(canDispatchSpaceLifecycle(space('ACTIVE'), 'ACTIVE', 'archive', false, false, true)).toBe(false);
    expect(canDispatchSpaceLifecycle(space('ARCHIVED'), 'ACTIVE', 'restore', false, false, false)).toBe(false);
  });
});
