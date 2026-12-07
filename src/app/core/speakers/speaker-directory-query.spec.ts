import { convertToParamMap } from '@angular/router';
import { DEFAULT_SPEAKER_DIRECTORY_QUERY, parseSpeakerDirectoryQuery, serializeSpeakerDirectoryQuery } from './speaker-directory-query';

describe('Speaker directory query state', () => {
  it('parses supported filters and pagination from URL params', () => {
    const query = parseSpeakerDirectoryQuery(convertToParamMap({ q: 'Ada', lifecycle: 'archived', privacy: 'restricted', industry: '3', skill: '8', event: '11', event_series: '12', ordering: '-name', page: '2', page_size: '50' }));
    expect(query).toEqual({ q: 'Ada', lifecycle: 'archived', privacy: 'restricted', industry: 3, skill: 8, event: 11, event_series: 12, ordering: '-name', page: 2, page_size: 50 });
  });
  it('omits default values when serializing URL state', () => { expect(serializeSpeakerDirectoryQuery(DEFAULT_SPEAKER_DIRECTORY_QUERY)).toEqual(expect.objectContaining({ q: null, lifecycle: null, privacy: null, ordering: null, page: null, page_size: null })); });
});
