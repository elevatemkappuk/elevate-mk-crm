/** Issued only after the API checks the caller and the owning resource. */
export type ProtectedMediaAccess =
  | { delivery: 'signed-url'; url: string; expires_in: number }
  | { delivery: 'api-stream'; url: string; expires_in: null };

export class ProtectedMediaError extends Error {
  override readonly name = 'ProtectedMediaError';
  constructor(readonly status: number = 0) { super('Protected media could not be retrieved.'); }
}
