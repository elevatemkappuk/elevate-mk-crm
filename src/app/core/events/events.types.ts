export type EventStatus = 'SCHEDULED' | 'POSTPONED' | 'COMPLETED' | 'CANCELLED';
export type EventPublicationStatus = 'UNPUBLISHED' | 'SCHEDULED' | 'PUBLISHED';

export interface EventRecord {
  id: number;
  public_id: string;
  name: string;
  short_description: string;
  description_html: string;
  start_at: string;
  end_at: string | null;
  timezone: string;
  format: 'IN_PERSON' | 'ONLINE';
  visibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY';
  status: EventStatus;
  publication_status: EventPublicationStatus;
  is_archived: boolean;
  venue: number | null;
}

export interface EventWriteRequest {
  name: string;
  short_description?: string;
  description_html?: string;
  start_at: string;
  end_at?: string | null;
  timezone: string;
  format: 'IN_PERSON' | 'ONLINE';
  visibility: 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY';
}
