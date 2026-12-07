import { ParamMap, Params } from '@angular/router';
import { SpeakerDirectoryQuery, SpeakerLifecycle, SpeakerOrdering, SpeakerPageSize, SpeakerPrivacy } from './speaker.types';

export const DEFAULT_SPEAKER_DIRECTORY_QUERY: SpeakerDirectoryQuery = { q: '', lifecycle: 'active', privacy: 'all', industry: '', skill: '', event: '', event_series: '', ordering: 'name', page: 1, page_size: 25 };
const lifecycles: SpeakerLifecycle[] = ['active', 'archived', 'all'];
const privacy: SpeakerPrivacy[] = ['restricted', 'unrestricted', 'all'];
const orderings: SpeakerOrdering[] = ['name', '-name', 'created', '-created'];
const sizes: SpeakerPageSize[] = [25, 50, 100];
function id(value: string | null): number | '' { const n = Number(value); return Number.isInteger(n) && n > 0 ? n : ''; }
function enumValue<T>(value: string | null, allowed: readonly T[], fallback: T): T { return allowed.includes(value as T) ? value as T : fallback; }
export function parseSpeakerDirectoryQuery(params: ParamMap): SpeakerDirectoryQuery {
  const pageSize = enumValue(params.get('page_size'), ['25', '50', '100'], '25');
  return { q: (params.get('q') ?? '').trim(), lifecycle: enumValue(params.get('lifecycle'), lifecycles, 'active'), privacy: enumValue(params.get('privacy'), privacy, 'all'), industry: id(params.get('industry')), skill: id(params.get('skill')), event: id(params.get('event')), event_series: id(params.get('event_series')), ordering: enumValue(params.get('ordering'), orderings, 'name'), page: Math.max(1, Number(params.get('page')) || 1), page_size: Number(pageSize) as SpeakerPageSize };
}
export function serializeSpeakerDirectoryQuery(query: SpeakerDirectoryQuery): Params { return { q: query.q || null, lifecycle: query.lifecycle === 'active' ? null : query.lifecycle, privacy: query.privacy === 'all' ? null : query.privacy, industry: query.industry || null, skill: query.skill || null, event: query.event || null, event_series: query.event_series || null, ordering: query.ordering === 'name' ? null : query.ordering, page: query.page === 1 ? null : String(query.page), page_size: query.page_size === 25 ? null : String(query.page_size) }; }
