import { normalizeExternalVideoReference } from './external-video-reference';

describe('normalizeExternalVideoReference', () => {
  it('accepts backend-compatible YouTube and Vimeo identifiers', () => {
    expect(normalizeExternalVideoReference('YOUTUBE', 'a_B-c123')).toBe('a_B-c123');
    expect(normalizeExternalVideoReference('VIMEO', '12345678')).toBe('12345678');
  });

  it('extracts YouTube IDs from supported watch, short, embed and short-link URLs', () => {
    expect(normalizeExternalVideoReference('YOUTUBE', 'https://www.youtube.com/watch?v=AbC_d-123')).toBe('AbC_d-123');
    expect(normalizeExternalVideoReference('YOUTUBE', 'https://youtu.be/AbC_d-123?t=30')).toBe('AbC_d-123');
    expect(normalizeExternalVideoReference('YOUTUBE', 'https://youtube.com/shorts/AbC_d-123')).toBe('AbC_d-123');
    expect(normalizeExternalVideoReference('YOUTUBE', 'https://youtube-nocookie.com/embed/AbC_d-123')).toBe('AbC_d-123');
  });

  it('extracts Vimeo IDs from supported standard and player URLs', () => {
    expect(normalizeExternalVideoReference('VIMEO', 'https://vimeo.com/12345678')).toBe('12345678');
    expect(normalizeExternalVideoReference('VIMEO', 'https://player.vimeo.com/video/12345678')).toBe('12345678');
  });

  it('rejects unsupported hosts, provider mismatches, invalid schemes and invalid IDs', () => {
    expect(normalizeExternalVideoReference('YOUTUBE', 'https://example.com/watch?v=AbC_d-123')).toBeNull();
    expect(normalizeExternalVideoReference('VIMEO', 'https://youtu.be/AbC_d-123')).toBeNull();
    expect(normalizeExternalVideoReference('YOUTUBE', 'javascript:alert(1)')).toBeNull();
    expect(normalizeExternalVideoReference('YOUTUBE', 'not a valid id')).toBeNull();
    expect(normalizeExternalVideoReference('VIMEO', 'https://vimeo.com/ab')).toBeNull();
  });
});
