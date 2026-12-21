'use client';
/**
 * Admin → Reports: the open report queue, most severe reasons first (the
 * backend sorts it). Each card shows what was reported (a short preview and a
 * link), who owns it, and who reported it. The moderator writes a reason and
 * removes the content, warns or bans its owner, or dismisses the report; the
 * backend resolves the report, writes the audit log and tells the owner and
 * the reporter (audit NB-010).
 *
 * Child-safety reports (DECISIONS 2026-12-09, decision 2) come first. Their
 * content is already hidden and under a 1-year evidence hold, so the choice
 * is "Confirm removal" (the hold stays) or "Restore" (the content comes back
 * and the hold ends). There is no download button: never save, forward or
 * re-upload suspected abuse material.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CHILD_SAFETY_REASONS, REMOVABLE_TARGETS, actOnReport, type ModerationAction, type ModerationReport } from '@/lib/api/moderation';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';
import { resolveMediaUrl } from '@/lib/media';

const REASON_LABELS: Record<string, string> = {
  child_safety: 'Child safety', underage: 'May be under 18', self_harm: 'Suicide or self-harm',
  violence: 'Violence or dangerous acts', nudity: 'Nudity or sexual content', hate: 'Hate or harassment',
  harassment: 'Harassment', scam: 'Scam or fraud', fake_business: 'Fake business or impersonation',
  inappropriate: 'Inappropriate', auto_flagged: 'Flagged automatically', spam: 'Spam', other: 'Something else',
};
const TARGET_LABELS: Record<string, string> = {
  post: 'Post', product: 'Listing', comment: 'Comment', message: 'Message', business_review: 'Business review', showroom: 'Website', story: 'Story', user: 'Account',
};
const RESTORED = 'Content restored';
const ACTION_DONE: Record<ModerationAction, string> = {
  remove_content: 'Content removed', warn: 'Owner warned', ban: 'Account suspended', dismiss: 'Report dismissed',
};

function ReportCard({ report, onDone }: { report: ModerationReport; onDone: (id: string) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<ModerationAction | null>(null);
  const severe = report.severity <= 6;
  const childSafety = CHILD_SAFETY_REASONS.includes(report.reason);
  const pending = Boolean(report.target_pending_review);
  const canRemove = REMOVABLE_TARGETS.includes(report.target_type) && !report.target_missing && (pending || !report.target_removed);
  const isSite = report.target_type === 'showroom';
  // A story has no page of its own: open its photo or video.
  const openLink = report.target_link ?? (report.target_type === 'story' ? resolveMediaUrl(report.target_media) : null);
  const reasonId = `report-reason-${report.id}`;

  const act = async (action: ModerationAction) => {
    if (action !== 'dismiss' && !reason.trim()) { toast.error('Write the reason first; the owner is told why.'); return; }
    if (action === 'remove_content' && isSite && !(await confirmAction({ title: tx('confirmDialog.takeSiteDown.title', 'Take this website down?'), description: tx('confirmDialog.takeSiteDown.body', 'Visitors see “This website is unavailable” until it is restored.'), confirmLabel: tx('confirmDialog.takeSiteDown.action', 'Take down'), destructive: true }))) return;
    if (action === 'ban' && !(await confirmAction({ title: tx('confirmDialog.suspend.title', 'Suspend this account?'), description: tx('confirmDialog.suspend.body', 'They are signed out right away.'), confirmLabel: tx('confirmDialog.suspend.action', 'Suspend'), destructive: true }))) return;
    if (action === 'dismiss' && pending && !(await confirmAction({ title: tx('confirmDialog.restore.title', 'Restore this content?'), description: tx('confirmDialog.restore.body', 'Everyone can see it again and the evidence hold ends.'), confirmLabel: tx('confirmDialog.restore.action', 'Restore') }))) return;
    setBusy(action);
    try {
      await actOnReport(report.id, action, reason.trim());
      toast.success(action === 'dismiss' && pending ? RESTORED : action === 'remove_content' && isSite ? 'Website taken down' : ACTION_DONE[action]);
      onDone(report.id);
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Action failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="bg-card border border-border/50 rounded-2xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold">{TARGET_LABELS[report.target_type] ?? report.target_type}</p>
        <span className={`text-xs px-2 py-0.5 rounded-full border ${severe ? 'bg-destructive/10 text-destructive border-destructive/30' : 'bg-secondary text-muted-foreground border-border/30'}`}>
          {REASON_LABELS[report.reason] ?? report.reason}
        </span>
        {pending && <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">hidden until you decide</span>}
        {report.target_removed && !pending && <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{isSite ? 'already taken down' : 'already removed'}</span>}
        {report.target_held && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
            evidence kept{report.target_held_until ? ` until ${new Date(report.target_held_until).toLocaleDateString()}` : ''}
          </span>
        )}
        {report.target_owner_banned && <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">owner suspended</span>}
      </div>

      <blockquote className="mt-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm whitespace-pre-wrap break-words line-clamp-4">
        {report.target_missing ? <span className="text-muted-foreground">The reported content no longer exists.</span>
          : report.target_preview || <span className="text-muted-foreground">No text preview.</span>}
      </blockquote>
      {openLink && (
        <Link href={openLink} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          Open the reported {(TARGET_LABELS[report.target_type] ?? 'item').toLowerCase()} <ExternalLink className="w-3 h-3" aria-hidden />
        </Link>
      )}
      {childSafety && (
        <p role="note" className="mt-2 text-xs text-destructive">
          Child safety: do not download, screenshot or forward this content. If it is abuse material, confirm the
          removal, ban the owner and report it to the police by hand (Content moderation ops runbook).
        </p>
      )}
      {report.details && <p className="text-xs text-muted-foreground mt-2">Reporter&apos;s note: {report.details}</p>}
      <p className="text-xs text-muted-foreground mt-1">
        Owner: {report.target_owner_name || report.target_owner_email || 'unknown'}
        {' · '}Reported by {report.is_automated ? 'the automatic content check' : report.reporter_email ?? 'a deleted account'}
        {' · '}{formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
      </p>

      <label htmlFor={reasonId} className="sr-only">Reason for the decision</label>
      <Textarea id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={1000}
        placeholder="Reason (sent to the owner; required to remove, warn or ban)" className="mt-3 text-sm" />
      <div className="flex flex-wrap gap-2 mt-2">
        {canRemove && (
          <Button size="sm" variant="destructive" className="h-8 text-xs rounded-full" disabled={busy !== null} onClick={() => act('remove_content')}>
            {busy === 'remove_content' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}{pending ? 'Confirm removal' : isSite ? 'Take down website' : 'Remove content'}
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-8 text-xs rounded-full" disabled={busy !== null || report.target_missing} onClick={() => act('warn')}>
          {busy === 'warn' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}Warn owner
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs rounded-full text-destructive" disabled={busy !== null || report.target_missing || Boolean(report.target_owner_banned)} onClick={() => act('ban')}>
          {busy === 'ban' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}Ban owner
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs rounded-full" disabled={busy !== null} onClick={() => act('dismiss')}>
          {busy === 'dismiss' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}{pending ? 'Restore' : 'Dismiss'}
        </Button>
      </div>
    </li>
  );
}

export default function ReportsQueue({ reports, onResolved }: { reports: ModerationReport[]; onResolved: () => void }) {
  if (!reports.length) {
    return (
      <div className="text-center py-16">
        <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-3" aria-hidden />
        <p className="text-sm font-medium">All clear!</p>
        <p className="text-xs text-muted-foreground">No pending reports.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-3" aria-label="Open reports, most severe first">
      {reports.map((r) => <ReportCard key={r.id} report={r} onDone={onResolved} />)}
    </ul>
  );
}
