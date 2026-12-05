import { describe, expect, it } from 'vitest';

import { eventTaxonomySlug } from './event-taxonomy';

describe('eventTaxonomySlug', () => {
  it('normalizes display names and respects category/tag API limits', () => {
    expect(eventTaxonomySlug('  Café & Culture  ')).toBe('cafe-culture');
    expect(eventTaxonomySlug('A'.repeat(150), 100)).toHaveLength(100);
    expect(eventTaxonomySlug('A'.repeat(150), 140)).toHaveLength(140);
  });
});
