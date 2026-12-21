'use client';
/**
 * Admin → Appeals (audit NB-012): appeals against moderation decisions,
 * oldest first. Each card shows the decision, the person's statement and who
 * decided. The reviewer writes a note (sent to the person) and upholds or
 * reverses; reversing restores the content or lifts the suspension. The
 * backend refuses a review by the admin who made the decision while another
 * admin exists (never allowed for child safety); the card says so up front.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { decideAppeal, fetchAppealQueue, type AdminAppeal, type AppealStatus } from '@/lib/api/appeals';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';

const ACTION_LABELS: Record<string, string> = { remove_content: 'Content removed', warn: 'Warning', ban: 'Account suspended' };
const TARGET_LABELS: Record<string, string> = {
  post: 'post', product: 'listing', comment: 'comment', message: 'message', business_review: 'review', showroom: 'website', user: 'account',
};
const FILTERS: Array<{ value: AppealStatus | 'all'; label: string }> = [
  { value: 'pending', label: 'Waiting' }, { value: 'upheld', label: 'Upheld' }, { value: 'reversed', label: 'Reversed' }, { value: 'all', label: 'All' },
];

function AppealCard({ appeal, onDone }: { appeal: AdminAppeal; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'upheld' | 'reversed' | null>(null);
  const noteId = `appeal-note-${appeal.id}`;
  const pending = appeal.status === 'pending';

  const act = async (outcome: 'upheld' | 'reversed') => {
    if (!note.trim()) { toast.error('Write the note first; the person is told why.'); return; }
    if (appeal.would_be_same_reviewer && !(await confirmAction({ title: tx('confirmDialog.sameReviewer.title', 'Review your own decision?'), description: tx('confirmDialog.sameReviewer.body', 'You made the original decision and no other admin is available. Your review will be recorded as made by the same admin.'), confirmLabel: tx('confirmDialog.continue', 'Continue') }))) return;
    setBusy(outcome);
    try {
      await decideAppeal(appeal.id, outcome, note.trim());
      toast.success(outcome === 'reversed' ? 'Decision reversed' : 'Decision upheld');
      onDone();
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Could not record the outcome'));
    } finally {
      setBusy(null);
    }
  };

  const what = `${ACTION_LABELS[appeal.action] ?? appeal.action}${appeal.action === 'remove_content' ? ` (${TARGET_LABELS[appeal.target_type] ?? appeal.target_type})` : ''}`;
  return (
    <li className="bg-card border border-border/50 rounded-2xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold">{what}</p>
        {appeal.report_reason === 'child_safety' && (
          <span className="text-[11px] px-2 py-0.5 rounded-full border bg-destructive/10 text-destructive border-destructive/30">Child safety</span>
        )}
        {!pending && <span className="text-[11px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{appeal.status}</span>}
        {appeal.same_reviewer && <span className="text-[11px] px-2 py-0.5 rounded-full bg-secondary text-warning">reviewed by the deciding admin</span>}
      </div>
      <p className="text-[11px] text-muted-foreground mt-1">
        By {appeal.appellant_name || appeal.appellant_email || 'a deleted account'}{appeal.appellant_banned ? ' (suspended)' : ''}
        {' · '}decided by {appeal.decided_by_email ?? 'unknown'} {formatDistanceToNow(new Date(appeal.decided_at), { addSuffix: true })}
        {' · '}appealed {formatDistanceToNow(new Date(appeal.created_at), { addSuffix: true })}
      </p>
      {appeal.decision_reason && <p className="text-sm mt-2"><span className="font-medium">Decision reason:</span> {appeal.decision_reason}</p>}
      {appeal.target_preview && (
        <blockquote className="mt-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm whitespace-pre-wrap break-words line-clamp-4">{appeal.target_preview}</blockquote>
      )}
      <div className="mt-2 rounded-xl border border-border/50 px-3 py-2">
        <p className="text-xs font-medium text-muted-foreground">Their appeal</p>
        <p className="text-sm whitespace-pre-wrap break-words">{appeal.statement}</p>
      </div>

      {pending ? (
        appeal.can_review ? (
          <>
            <label htmlFor={noteId} className="sr-only">Note to the person</label>
            <Textarea id={noteId} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000}
              placeholder="Note (sent to the person; required)" className="mt-3 text-sm" />
            {appeal.would_be_same_reviewer && (
              <p className="text-xs text-warning mt-1">You made this decision. You can review it only because no other admin is available; this is recorded.</p>
            )}
            <div className="flex flex-wrap gap-2 mt-2">
              <Button size="sm" className="h-8 text-xs rounded-full" disabled={busy !== null} onClick={() => act('reversed')}>
                {busy === 'reversed' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}Reverse decision
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs rounded-full" disabled={busy !== null} onClick={() => act('upheld')}>
                {busy === 'upheld' && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}Uphold decision
              </Button>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground mt-3" role="note">{appeal.review_blocked_reason ?? 'Another admin must review this appeal.'}</p>
        )
      ) : (
        <p className="text-xs text-muted-foreground mt-3">
          {appeal.reviewed_by_email ?? 'An admin'}: {appeal.review_note}
        </p>
      )}
    </li>
  );
}

export default function AppealsQueue() {
  const [status, setStatus] = useState<AppealStatus | 'all'>('pending');
  const [appeals, setAppeals] = useState<AdminAppeal[] | null>(null);

  const load = useCallback(async () => {
    try {
      setAppeals(await fetchAppealQueue(status));
    } catch (err) {
      setAppeals([]);
      toast.error(String(apiErrorBody(err)?.error ?? 'Could not load appeals'));
    }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button key={f.value} type="button" onClick={() => setStatus(f.value)} aria-pressed={status === f.value}
            className={`rounded-full px-3 py-1 text-xs font-medium border ${status === f.value ? 'bg-foreground text-background border-foreground' : 'bg-card border-border/50 text-muted-foreground'}`}>
            {f.label}
          </button>
        ))}
        <Button size="sm" variant="ghost" className="h-7 text-xs ml-auto" onClick={() => void load()}>
          <RefreshCw className="w-3 h-3 mr-1" aria-hidden />Refresh
        </Button>
      </div>
      {appeals === null ? (
        <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label="Loading" /></div>
      ) : appeals.length === 0 ? (
        <div className="text-center py-16">
          <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-3" aria-hidden />
          <p className="text-sm font-medium">No appeals here.</p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Appeals">
          {appeals.map((a) => <AppealCard key={a.id} appeal={a} onDone={() => void load()} />)}
        </ul>
      )}
    </div>
  );
}
