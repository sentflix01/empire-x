/** Certificates and awards on a person's profile (backend/routes/credentials.ts; DECISIONS 2027-01-01). */
import client from '@/lib/api/client';

export interface Credential {
  id: string;
  kind: 'certificate' | 'award';
  name: string;
  issuer: string;
  issued_year: number | null;
  /** YYYY-MM-DD */
  valid_until: string | null;
  expired: boolean;
  credential_number: string | null;
  link: string | null;
}
/** What the form sends: every field is text. */
export type CredentialForm = Record<'name' | 'issuer' | 'issued_year' | 'valid_until' | 'credential_number' | 'link', string> & { kind: Credential['kind'] };

const PATH = '/api/credentials';
const one = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

/** Throws when it cannot be loaded, so a page never shows "none" instead. */
export async function fetchCredentials(userId: string): Promise<Credential[]> {
  const { data } = await client.get<Credential[]>(`${PATH}?user_id=${encodeURIComponent(userId)}`);
  if (!Array.isArray(data)) throw new Error('unexpected credentials');
  return data;
}
export const saveCredential = async (form: CredentialForm, id?: string): Promise<Credential> =>
  (id ? await client.put<Credential>(one(id), form) : await client.post<Credential>(PATH, form)).data;
/** reason: only when an admin removes someone else's; the person gets it. */
export const deleteCredential = async (id: string, reason?: string) => { await client.delete(one(id), reason ? { data: { reason } } : undefined); };
