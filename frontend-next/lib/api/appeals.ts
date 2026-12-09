/**
 * appeals.ts — appeals against moderation decisions (/api/appeals, audit
 * NB-012). The backend owns every rule (backend/lib/appeals.ts): who may
 * appeal, the 180-day window, one appeal per decision and the different-admin
 * review. This file only carries the requests.
 *
 * Signed in, the shared axios client sends the session. On the signed-out
 * /appeal page a short-lived appeal token is sent instead, with plain fetch so
 * the session refresh and sign-in redirect of the client never get involved.
 */
import client from './client';

export type AppealableAction = 'remove_content' | 'warn' | 'ban';
export type AppealStatus = 'pending' | 'upheld' | 'reversed';

export interface AppealSummary {
  id: string;
  status: AppealStatus;
  statement: string;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
}

export interface MyDecision {
  id: string;
  target_type: string;
  action: AppealableAction;
  reason: string | null;
  decided_at: string;
  appeal_deadline: string;
  target_preview: string | null;
  can_appeal: boolean;
  appeal: AppealSummary | null;
}

export interface AdminAppeal {
  id: string;
  status: AppealStatus;
  statement: string;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
  same_reviewer: boolean;
  target_type: string;
  action: AppealableAction;
  decision_reason: string | null;
  decided_at: string;
  decided_by_email: string | null;
  reviewed_by_email: string | null;
  appellant_email: string | null;
  appellant_name: string | null;
  appellant_banned: boolean | null;
  report_reason: string | null;
  target_preview: string | null;
  target_removed: boolean | null;
  can_review: boolean;
  review_blocked_reason: string | null;
  would_be_same_reviewer: boolean;
}

export const STATEMENT_MIN = 10;
export const STATEMENT_MAX = 2000;
export const APPEAL_WINDOW_DAYS = 180;

/** An error with the API's message and code, for the signed-out fetch calls. */
export class AppealRequestError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

async function appealFetch<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'omit',
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) {
    throw new AppealRequestError(typeof data.error === 'string' ? data.error : 'Something went wrong. Try again.', res.status,
      typeof data.code === 'string' ? data.code : undefined);
  }
  return data as T;
}

// ── Signed in ────────────────────────────────────────────────────────────────

export async function fetchMyDecisions(): Promise<MyDecision[]> {
  const { data } = await client.get<{ decisions: MyDecision[] }>('/api/appeals/mine');
  return Array.isArray(data?.decisions) ? data.decisions : [];
}

export async function submitAppeal(decisionId: string, statement: string): Promise<void> {
  await client.post('/api/appeals', { decision_id: decisionId, statement });
}

// ── Signed out (/appeal) ─────────────────────────────────────────────────────

export async function requestAppealCode(email: string): Promise<void> {
  await appealFetch('/api/appeals/start', { method: 'POST', body: { email } });
}

export async function verifyAppealCode(email: string, code: string): Promise<{ appeal_token: string; expires_in: number }> {
  return appealFetch('/api/appeals/verify', { method: 'POST', body: { email, code } });
}

export async function fetchMyDecisionsWithToken(token: string): Promise<MyDecision[]> {
  const data = await appealFetch<{ decisions: MyDecision[] }>('/api/appeals/mine', { token });
  return Array.isArray(data?.decisions) ? data.decisions : [];
}

export async function submitAppealWithToken(token: string, decisionId: string, statement: string): Promise<void> {
  await appealFetch('/api/appeals', { method: 'POST', body: { decision_id: decisionId, statement }, token });
}

// ── Admin ────────────────────────────────────────────────────────────────────

export async function fetchAppealQueue(status: AppealStatus | 'all' = 'pending'): Promise<AdminAppeal[]> {
  const { data } = await client.get<AdminAppeal[]>('/api/appeals/queue', { params: { status, limit: '100' } });
  return Array.isArray(data) ? data : [];
}

export async function decideAppeal(appealId: string, outcome: 'upheld' | 'reversed', note: string): Promise<void> {
  await client.post(`/api/appeals/${appealId}/decide`, { outcome, note });
}
