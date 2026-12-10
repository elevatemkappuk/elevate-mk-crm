import { ParamMap, Params } from '@angular/router';

export type ArrangementReturnContext =
  | { kind: 'event-sponsorships'; eventId: number; parentSeriesId: number | null }
  | { kind: 'event-series-sponsorships'; seriesId: number }
  | { kind: 'sponsor'; sponsorId: number };

function positiveInteger(value: string | null): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function readArrangementReturnContext(params: ParamMap): ArrangementReturnContext | null {
  const kind = params.get('return_context');
  if (kind === 'event-sponsorships') {
    const eventId = positiveInteger(params.get('return_event_id'));
    if (!eventId) return null;
    const parentContext = params.get('return_event_parent_context');
    const parentSeriesId = parentContext === 'event-series-occurrences'
      ? positiveInteger(params.get('return_event_parent_series_id'))
      : null;
    return { kind, eventId, parentSeriesId };
  }
  if (kind === 'event-series-sponsorships') {
    const seriesId = positiveInteger(params.get('return_series_id'));
    return seriesId ? { kind, seriesId } : null;
  }
  if (kind === 'sponsor') {
    const sponsorId = positiveInteger(params.get('return_sponsor_id'));
    return sponsorId ? { kind, sponsorId } : null;
  }
  return null;
}

export function readArrangementCreationContext(params: ParamMap): ArrangementReturnContext | null {
  const explicit = readArrangementReturnContext(params);
  if (explicit) return explicit;
  const eventId = positiveInteger(params.get('event_id'));
  if (eventId) {
    const parentSeriesId = params.get('return_context') === 'event-series-occurrences'
      ? positiveInteger(params.get('return_series_id'))
      : null;
    return { kind: 'event-sponsorships', eventId, parentSeriesId };
  }
  const seriesId = positiveInteger(params.get('event_series_id'));
  if (seriesId) return { kind: 'event-series-sponsorships', seriesId };
  const sponsorId = positiveInteger(params.get('sponsor_id'));
  return sponsorId ? { kind: 'sponsor', sponsorId } : null;
}

export function arrangementReturnQueryParams(context: ArrangementReturnContext | null): Params {
  if (!context) return {};
  if (context.kind === 'event-sponsorships') {
    return {
      return_context: context.kind,
      return_event_id: context.eventId,
      ...(context.parentSeriesId ? {
        return_event_parent_context: 'event-series-occurrences',
        return_event_parent_series_id: context.parentSeriesId,
      } : {}),
    };
  }
  if (context.kind === 'event-series-sponsorships') return { return_context: context.kind, return_series_id: context.seriesId };
  return { return_context: context.kind, return_sponsor_id: context.sponsorId };
}
