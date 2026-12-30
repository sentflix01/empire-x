'use client';
/**
 * The moderation decisions about one person, each with its appeal state and,
 * while an appeal is possible, a form to write one. Shared by Settings →
 * Account standing (signed in) and the signed-out /appeal page; the caller
 * supplies how to submit. The backend decides what can be appealed
 * (can_appeal) and enforces it again on submit.
 */
import React, { useState } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { APPEAL_WINDOW_DAYS, STATEMENT_MAX, STATEMENT_MIN, type MyDecision } from '@/lib/api/appeals';

const ACTION_LABELS: Record<string, string> = {
  remove_content: 'Content removed', warn: 'Warning', ban: 'Account suspended',
};
const TARGET_LABELS: Record<string, string> = {
  post: 'post', product: 'listing', comment: 'comment', message: 'message', business_review: 'review', showroom: 'website', user: 'account',
};
const STATUS_TEXT: Record<string, string> = {
  pending: 'Appeal sent: waiting for review',
  upheld: 'Appeal reviewed: the decision stands',
  reversed: 'Appeal successful: the decision was reversed',
};

const day = (iso: string) => format(new Date(iso), 'd MMM yyyy');

function DecisionItem({ decision, onAppeal }: { decision: MyDecision; onAppeal: (id: string, statement: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [statement, setStatement] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fieldId = `appeal-statement-${decision.id}`;
  const errorId = `${fieldId}-error`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = statement.trim();
    if (text.length < STATEMENT_MIN) { setError(`Write at least ${STATEMENT_MIN} characters.`); return; }
    setBusy(true);
    setError('');
    try {
      await onAppeal(decision.id, text);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The appeal could not be sent. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const title = `${ACTION_LABELS[decision.action] ?? decision.action}${decision.action === 'remove_content' ? ` (${TARGET_LABELS[decision.target_type] ?? 'content'})` : ''}`;
  return (
    <li className="bg-card border border-border/50 rounded-2xl p-4">
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs text-muted-foreground mt-0.5">Decided {day(decision.decided_at)}</p>
      {decision.reason && <p className="text-sm mt-2"><span className="font-medium">Reason:</span> {decision.reason}</p>}
      {decision.target_preview && (
        <blockquote className="mt-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm whitespace-pre-wrap break-words line-clamp-3">{decision.target_preview}</blockquote>
      )}

      {decision.appeal ? (
        <div className="mt-3 rounded-xl border border-border/50 px-3 py-2 text-sm" role="status">
          <p className="font-medium">{STATUS_TEXT[decision.appeal.status] ?? decision.appeal.status}</p>
          <p className="text-xs text-muted-foreground">Sent {day(decision.appeal.created_at)}{decision.appeal.reviewed_at ? ` · reviewed ${day(decision.appeal.reviewed_at)}` : ''}</p>
          {decision.appeal.review_note && <p className="mt-1">Reviewer&apos;s note: {decision.appeal.review_note}</p>}
        </div>
      ) : decision.can_appeal ? (
        open ? (
          <form onSubmit={submit} className="mt-3 space-y-2" noValidate>
            <label htmlFor={fieldId} className="text-sm font-medium">Why was this decision wrong?</label>
            <Textarea data-page-guide="page-form" id={fieldId} value={statement} onChange={(e) => setStatement(e.target.value)} rows={4}
              maxLength={STATEMENT_MAX} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} className="text-sm" />
            <p className="text-xs text-muted-foreground">{statement.trim().length}/{STATEMENT_MAX}. You can appeal each decision once; where possible, a different person reviews it.</p>
            {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button data-page-guide="page-form-save" type="submit" size="sm" disabled={busy}>{busy && <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden />}Send appeal</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button data-page-guide="standing-appeal" size="sm" variant="outline" onClick={() => setOpen(true)}>Appeal this decision</Button>
            <span className="text-xs text-muted-foreground">Until {day(decision.appeal_deadline)}</span>
          </div>
        )
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">The {APPEAL_WINDOW_DAYS}-day appeal period ended on {day(decision.appeal_deadline)}.</p>
      )}
    </li>
  );
}

export default function DecisionList({ decisions, onAppeal }: { decisions: MyDecision[]; onAppeal: (id: string, statement: string) => Promise<void> }) {
  if (!decisions.length) {
    return (
      <div className="text-center py-10">
        <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" aria-hidden />
        <p className="text-sm font-medium">No moderation decisions about you.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-3" aria-label="Moderation decisions about you">
      {decisions.map((d) => <DecisionItem key={d.id} decision={d} onAppeal={onAppeal} />)}
    </ul>
  );
}
