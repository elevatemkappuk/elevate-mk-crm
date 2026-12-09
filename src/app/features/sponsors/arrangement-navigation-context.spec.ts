import { convertToParamMap } from '@angular/router';
import { arrangementReturnQueryParams, readArrangementCreationContext, readArrangementReturnContext } from './arrangement-navigation-context';

describe('arrangement navigation context', () => {
  it('validates an Event sponsorship context and preserves its Series parent', () => {
    const context = readArrangementReturnContext(convertToParamMap({
      return_context: 'event-sponsorships', return_event_id: '24',
      return_event_parent_context: 'event-series-occurrences', return_event_parent_series_id: '2',
    }));
    expect(context).toEqual({ kind: 'event-sponsorships', eventId: 24, parentSeriesId: 2 });
    expect(arrangementReturnQueryParams(context)).toEqual(expect.objectContaining({ return_event_id: 24, return_event_parent_series_id: 2 }));
  });

  it('rejects incomplete or unsupported contexts for safe directory fallback', () => {
    expect(readArrangementReturnContext(convertToParamMap({ return_context: 'event-sponsorships' }))).toBeNull();
    expect(readArrangementReturnContext(convertToParamMap({ return_context: 'external', return_event_id: '24' }))).toBeNull();
  });

  it('supports Series and Sponsor entry points and contextual creation fallbacks', () => {
    expect(readArrangementReturnContext(convertToParamMap({ return_context: 'event-series-sponsorships', return_series_id: '3' }))).toEqual({ kind: 'event-series-sponsorships', seriesId: 3 });
    expect(readArrangementReturnContext(convertToParamMap({ return_context: 'sponsor', return_sponsor_id: '5' }))).toEqual({ kind: 'sponsor', sponsorId: 5 });
    expect(readArrangementCreationContext(convertToParamMap({ event_id: '24' }))).toEqual({ kind: 'event-sponsorships', eventId: 24, parentSeriesId: null });
    expect(readArrangementCreationContext(convertToParamMap({ event_id: '24', return_context: 'event-series-occurrences', return_series_id: '2' }))).toEqual({ kind: 'event-sponsorships', eventId: 24, parentSeriesId: 2 });
  });
});
