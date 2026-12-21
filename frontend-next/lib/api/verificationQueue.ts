/**
 * verificationQueue.ts — the admin review queue for identity-verification
 * requests (/api/verification, audit NB-471). The backend owns every rule:
 * admin with two-factor sign-in, audited document links that expire after 5
 * minutes, and the approve/reject transaction (badge and audit row together).
 */
import client from './client';

export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export type VerificationKind = 'personal' | 'business' | 'creator' | 'official';

export interface VerificationQueueItem {
  id: string;
  user_id: string;
  status: VerificationStatus;
  verification_type: VerificationKind;
  reason: string | null;
  supporting_docs: string | null;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by_email: string | null;
  documents_deleted_at: string | null;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  has_selfie: boolean;
  has_id_document: boolean;
  pending_total: number;
}

export interface DocumentLink { url: string; expires_in?: number; legacy?: boolean }

export async function fetchVerificationQueue(status: VerificationStatus = 'pending'): Promise<VerificationQueueItem[]> {
  const { data } = await client.get<VerificationQueueItem[]>('/api/verification', { params: { status, limit: 50 } });
  return Array.isArray(data) ? data : [];
}

export async function fetchVerificationDocuments(id: string): Promise<{ selfie: DocumentLink | null; id_document: DocumentLink | null }> {
  const { data } = await client.get(`/api/verification/${id}/documents`);
  return { selfie: data?.selfie ?? null, id_document: data?.id_document ?? null };
}

export async function decideVerification(id: string, decision: 'approve' | 'reject', note: string): Promise<{ badge_revoked?: boolean }> {
  const { data } = await client.put(`/api/verification/${id}/${decision}`, { note: note || undefined });
  return data ?? {};
}
