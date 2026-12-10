import { ParamMap, Params } from '@angular/router';

export interface EventReturnContext {
  kind: 'event-series-occurrences';
  seriesId: number;
}

export function readEventReturnContext(params: ParamMap): EventReturnContext | null {
  const seriesId = Number(params.get('return_series_id'));
  return params.get('return_context') === 'event-series-occurrences' && Number.isInteger(seriesId) && seriesId > 0
    ? { kind: 'event-series-occurrences', seriesId }
    : null;
}

export function eventReturnQueryParams(context: EventReturnContext | null): Params {
  return context ? { return_context: context.kind, return_series_id: context.seriesId } : {};
}
