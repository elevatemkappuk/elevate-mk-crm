export type ExternalVideoProvider = 'YOUTUBE' | 'VIMEO';

const validIdentifier = /^[A-Za-z0-9_-]{3,128}$/;

/** Normalize an accepted provider URL or identifier to the backend's existing video-ID contract. */
export function normalizeExternalVideoReference(provider: ExternalVideoProvider, reference: string): string | null {
  const value = reference.trim();
  if (validIdentifier.test(value)) return value;

  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let identifier = '';
  if (provider === 'YOUTUBE') {
    if (host === 'youtu.be') identifier = url.pathname.split('/').filter(Boolean)[0] ?? '';
    else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments[0] === 'watch') identifier = url.searchParams.get('v') ?? '';
      else if (['embed', 'shorts', 'live'].includes(segments[0] ?? '')) identifier = segments[1] ?? '';
    }
  } else if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
    const segments = url.pathname.split('/').filter(Boolean);
    identifier = segments[0] === 'video' ? segments[1] ?? '' : segments[0] ?? '';
  }

  return validIdentifier.test(identifier) ? identifier : null;
}
