/**
 * moderation.ts — the admin report queue (/api/moderation/reports) and admin
 * content removal. The backend owns the rules (lib/moderation.ts): it sorts
 * the queue by severity, requires a reason for every action, resolves the
 * report, writes the audit log and notifies the people involved.
 */
import client from './client';

export type ReportTargetType = 'user' | 'post' | 'product' | 'comment' | 'message' | 'business_review' | 'showroom' | 'story';
export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';
export type ModerationAction = 'remove_content' | 'warn' | 'ban' | 'dismiss';

export interface ModerationReport {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  is_automated: boolean;
  reporter_email: string | null;
  created_at: string;
  severity: number;
  target_owner_id: string | null;
  target_owner_email: string | null;
  target_owner_name: string | null;
  target_owner_banned: boolean | null;
  target_preview: string | null;
  target_removed: boolean;
  target_missing: boolean;
  target_link: string | null;
  /** Photo or video of the reported thing; a story has no page of its own, so admins open this. */
  target_media?: string | null;
  /** Hidden by a child-safety report until an admin confirms the removal or restores it. */
  target_pending_review?: boolean;
  /** Under an evidence hold (child safety: 1 year); the purge and account deletion keep it. */
  target_held?: boolean;
  target_held_until?: string | null;
}

/** Targets the backend can hide; accounts take warn or ban. */
export const REMOVABLE_TARGETS: ReadonlyArray<ReportTargetType> = ['post', 'product', 'comment', 'message', 'business_review', 'showroom', 'story'];

/** Reasons the backend treats as child safety (top of the queue, hidden at once, admins alerted). */
export const CHILD_SAFETY_REASONS: ReadonlyArray<string> = ['child_safety', 'underage'];

export async function fetchReports(status: ReportStatus | 'all' = 'pending', limit = 100): Promise<ModerationReport[]> {
  const { data } = await client.get<ModerationReport[]>('/api/moderation/reports', { params: { status, limit: String(limit) } });
  return Array.isArray(data) ? data : [];
}

export async function actOnReport(reportId: string, action: ModerationAction, reason?: string): Promise<void> {
  await client.post(`/api/moderation/reports/${reportId}/action`, { action, reason: reason || undefined });
}

/** Admin "remove" on a post or product: hidden everywhere, kept as evidence. A reason is required. */
export async function removeAsAdmin(targetType: 'post' | 'product', id: string, reason: string, reportId?: string): Promise<void> {
  await client.delete(`/api/admin/${targetType === 'post' ? 'posts' : 'products'}/${id}`, { data: { reason, report_id: reportId } });
}

// ── Websites (Admin → Websites; DECISIONS 2026-12-18) ───────────────────────

export type AdminSiteFilter = 'all' | 'published' | 'taken_down';

export interface AdminSite {
  id: string;
  title: string;
  slug: string | null;
  category: string;
  status: 'draft' | 'published' | 'archived';
  created_at: string;
  view_count: number;
  removed_at: string | null;
  removal_reason: string | null;
  status_before_removal: string | null;
  owner_id: string;
  owner_email: string | null;
  owner_name: string | null;
  open_reports: number;
}

export async function fetchAdminSites(q = '', filter: AdminSiteFilter = 'all', limit = 50): Promise<AdminSite[]> {
  const { data } = await client.get<{ showrooms: AdminSite[] }>('/api/admin/showrooms', { params: { q, filter, limit: String(limit) } });
  return Array.isArray(data?.showrooms) ? data.showrooms : [];
}

/** Takes a website down: hidden everywhere, kept, the owner told why and able to appeal. A reason is required. */
export async function takeDownSite(id: string, reason: string): Promise<void> {
  await client.post(`/api/admin/showrooms/${id}/takedown`, { reason });
}

/** Puts a taken-down website back with the status it had before. A reason is required (sent to the owner). */
export async function restoreSite(id: string, reason: string): Promise<{ status: string }> {
  const { data } = await client.post<{ status: string }>(`/api/admin/showrooms/${id}/restore`, { reason });
  return data;
}
