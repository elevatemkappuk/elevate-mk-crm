export interface AuditActorPresentation {
  display_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  kind?: string | null;
  contact_restricted?: boolean;
}

/** Formats an already-authorised audit actor without performing identity lookups. */
export function formatAuditActor(actor: AuditActorPresentation | null | undefined, fallback = 'System activity'): string {
  if (!actor) return fallback;
  if (actor.kind?.toUpperCase() === 'SYSTEM') return 'System activity';
  if (actor.contact_restricted) return 'Restricted user';
  return actor.display_name?.trim() || actor.full_name?.trim() || actor.email?.trim() || 'User identity unavailable';
}
