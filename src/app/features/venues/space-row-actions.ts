import { VenueSpace, LifecycleState } from '../../core/venues/venue.types';

export type SpaceLifecycleAction = 'archive' | 'restore' | 'deactivate' | 'reactivate';

export function canDispatchSpaceLifecycle(space: VenueSpace, parentState: LifecycleState | undefined, action: SpaceLifecycleAction, canManage: boolean, canArchive: boolean, canRestore: boolean): boolean {
  const permitted = action === 'archive' ? canArchive : action === 'restore' ? canRestore : canManage;
  if (!permitted) return false;
  if (action === 'restore') return space.lifecycle_state === 'ARCHIVED';
  return space.lifecycle_state !== 'ARCHIVED' && parentState !== 'ARCHIVED';
}
