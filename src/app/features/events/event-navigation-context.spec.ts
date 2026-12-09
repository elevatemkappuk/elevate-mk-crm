import { eventReturnQueryParams, readEventReturnContext } from './event-navigation-context';

describe('event navigation context', () => {
  const params = (values: Record<string, string | null>) => ({
    get: (key: string) => values[key] ?? null,
  }) as any;

  it('accepts a valid Event Series occurrences context', () => {
    expect(readEventReturnContext(params({ return_context: 'event-series-occurrences', return_series_id: '42' }))).toEqual({
      kind: 'event-series-occurrences',
      seriesId: 42,
    });
  });

  it('rejects missing, malformed or unrecognised contexts', () => {
    expect(readEventReturnContext(params({ return_context: null, return_series_id: '42' }))).toBeNull();
    expect(readEventReturnContext(params({ return_context: 'event-series-occurrences', return_series_id: '0' }))).toBeNull();
    expect(readEventReturnContext(params({ return_context: 'other', return_series_id: '42' }))).toBeNull();
  });

  it('serialises only validated context values', () => {
    expect(eventReturnQueryParams({ kind: 'event-series-occurrences', seriesId: 42 })).toEqual({
      return_context: 'event-series-occurrences',
      return_series_id: 42,
    });
    expect(eventReturnQueryParams(null)).toEqual({});
  });
});
