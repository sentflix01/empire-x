'use client';
/**
 * Admin → Verification → Requests (audit NB-471): identity-verification
 * requests with their ID documents, oldest waiting first. The reviewer opens
 * the documents (short-lived links; every opening is in the audit log), then
 * approves (the badge appears on the profile) or rejects with a note the
 * person sees. An approved request can be rejected later, which removes the badge.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, FileText, Loader2, RefreshCw } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import {
  decideVerification, fetchVerificationDocuments, fetchVerificationQueue,
  type DocumentLink, type VerificationQueueItem, type VerificationStatus,
} from '@/lib/api/verificationQueue';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';

const FILTERS: Array<{ value: VerificationStatus; label: string }> = [
  { value: 'pending', label: 'Waiting' }, { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }, { value: 'withdrawn', label: 'Withdrawn' },
];
const KIND_LABELS: Record<string, string> = { personal: 'Personal', business: 'Business', creator: 'Creator', official: 'Official' };

function DocLink({ label, link }: { label: string; link: DocumentLink | null }) {
  if (!link) return <span className="text-xs text-muted-foreground">{label}: not provided</span>;
  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
      className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-primary hover:underline">
      <ExternalLink className="w-3 h-3" aria-hidden />{label}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function RequestCard({ item, onDone }: { item: VerificationQueueItem; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | 'docs' | null>(null);
  const [docs, setDocs] = useState<{ selfie: DocumentLink | null; id_document: DocumentLink | null } | null>(null);
  const noteId = `verification-note-${item.id}`;
  const name = item.display_name || item.email || 'A deleted account';
  const documentsGone = Boolean(item.documents_deleted_at) || (!item.has_selfie && !item.has_id_document);

  const openDocs = async () => {
    setBusy('docs');
    try {
      setDocs(await fetchVerificationDocuments(item.id));
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Could not open the documents'));
    } finally {
      setBusy(null);
    }
  };

  const act = async (decision: 'approve' | 'reject') => {
    if (decision === 'reject' && !note.trim()) { toast.error('Write a note first; the person is told why.'); return; }
    if (decision === 'reject' && item.status === 'approved' && !(await confirmAction({ title: tx('confirmDialog.rejectApproved.title', 'Reject {{name}}’s approved request?', { name }), description: tx('confirmDialog.rejectApproved.body', 'Their badge is removed.'), confirmLabel: tx('confirmDialog.rejectApproved.action', 'Reject'), destructive: true }))) return;
    setBusy(decision);
    try {
      const result = await decideVerification(item.id, decision, note.trim());
      toast.success(decision === 'approve' ? 'Approved: the badge is on their profile' : result.badge_revoked ? 'Rejected and badge removed' : 'Request rejected');
      onDone();
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Could not record the decision'));
      onDone();
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="bg-card border border-border/50 rounded-2xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold">{name}</p>
        <VerifiedBadge type={item.verification_type} size="sm" />
        <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{KIND_LABELS[item.verification_type] ?? item.verification_type}</span>
      </div>
      <p className="text-xs text-muted-foreground mt-1">
        {item.email ?? 'no email'} · asked {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
        {item.reviewed_at && <> · decided {formatDistanceToNow(new Date(item.reviewed_at), { addSuffix: true })}{item.reviewed_by_email ? ` by ${item.reviewed_by_email}` : ''}</>}
      </p>
      {item.reason && (
        <div className="mt-2 rounded-xl border border-border/50 px-3 py-2">
          <p className="text-xs font-medium text-muted-foreground">Why they ask</p>
          <p className="text-sm whitespace-pre-wrap break-words">{item.reason}</p>
        </div>
      )}
      {item.supporting_docs && <p className="text-xs mt-2 break-words"><span className="font-medium">Supporting links:</span> {item.supporting_docs}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {documentsGone ? (
          <p className="text-xs text-muted-foreground">The documents were deleted (retention or the person withdrew consent).</p>
        ) : docs ? (
          <>
            <DocLink label="Selfie" link={docs.selfie} />
            <DocLink label="ID document" link={docs.id_document} />
            <span className="text-xs text-muted-foreground">Links expire after 5 minutes.</span>
          </>
        ) : (
          <Button size="sm" variant="outline" className="h-9 text-xs rounded-full" disabled={busy !== null} onClick={() => void openDocs()}>
            {busy === 'docs' ? <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden /> : <FileText className="w-3 h-3 mr-1" aria-hidden />}
            View documents
          </Button>
        )}
      </div>

      {item.status === 'pending' || item.status === 'approved' ? (
        <>
          <label htmlFor={noteId} className="sr-only">Note to the person</label>
          <Textarea id={noteId} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000}
            placeholder={item.status === 'pending' ? 'Note (sent to the person; required to reject)' : 'Why the badge is removed (required)'} className="mt-3 text-sm" />
          <div className="flex flex-wrap gap-2 mt-2">
            {item.status === 'pending' && (
              <Button size="sm" className="h-9 text-xs rounded-full" disabled={busy !== null} onClick={() => void act('approve')}>
                {busy === 'approve' && <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden />}Approve
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-9 text-xs rounded-full text-destructive border-destructive/30" disabled={busy !== null} onClick={() => void act('reject')}>
              {busy === 'reject' && <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden />}{item.status === 'approved' ? 'Reject and remove badge' : 'Reject'}
            </Button>
          </div>
        </>
      ) : item.admin_note ? (
        <p className="text-xs text-muted-foreground mt-3">Note: {item.admin_note}</p>
      ) : null}
    </li>
  );
}

export default function VerificationRequestsQueue() {
  const [status, setStatus] = useState<VerificationStatus>('pending');
  const [items, setItems] = useState<VerificationQueueItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setItems(await fetchVerificationQueue(status));
    } catch (err) {
      setItems([]);
      setFailed(true);
      toast.error(String(apiErrorBody(err)?.error ?? 'Could not load verification requests'));
    }
  }, [status]);
  useEffect(() => { setItems(null); void load(); }, [load]);

  const waiting = status === 'pending' && items?.length ? items[0].pending_total : null;
  return (
    <section className="space-y-3" aria-labelledby="verification-requests-heading">
      <div className="flex flex-wrap items-center gap-1.5">
        <h2 id="verification-requests-heading" className="text-sm font-semibold mr-2">
          ID verification requests{waiting ? ` · ${waiting} waiting` : ''}
        </h2>
        <div role="group" aria-label="Show requests" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.value} type="button" onClick={() => setStatus(f.value)} aria-pressed={status === f.value}
              className={`min-h-[32px] rounded-full px-3 py-1 text-xs font-medium border ${status === f.value ? 'bg-foreground text-background border-foreground' : 'bg-card border-border/50 text-muted-foreground'}`}>
              {f.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="h-8 text-xs ml-auto" onClick={() => void load()}>
          <RefreshCw className="w-3 h-3 mr-1" aria-hidden />Refresh
        </Button>
      </div>
      {items === null ? (
        <div className="flex justify-center py-10" role="status" aria-label="Loading verification requests"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-hidden /></div>
      ) : failed ? (
        <p className="text-center py-8 text-sm text-muted-foreground" role="alert">Could not load the requests. Use Refresh to try again.</p>
      ) : items.length === 0 ? (
        <div className="text-center py-10">
          <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" aria-hidden />
          <p className="text-sm font-medium">No requests here.</p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Verification requests">
          {items.map((item) => <RequestCard key={item.id} item={item} onDone={() => void load()} />)}
        </ul>
      )}
    </section>
  );
}
