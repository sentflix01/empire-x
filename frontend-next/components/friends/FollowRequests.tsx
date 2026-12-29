'use client';
/**
 * People waiting for my answer, at the top of Friends. Shown only when there are any (DECISIONS 2026-12-28 "Follow
 * requests"). The notice links to #follow-requests, so the section scrolls into view and takes focus when it opens.
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import UserIdentity from '@/components/ui/UserIdentity';
import { answerFollowRequest, followRequests, type FollowRequest } from '@/lib/socialApi';

export default function FollowRequests() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<FollowRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  /** Where focus goes once the new rows are drawn: the title (opened from the notice), or the row at this place. */
  const focusNext = useRef<'title' | number | null>(null);

  useEffect(() => {
    let live = true;
    followRequests().then((page) => {
      if (!live) return;
      if (page.requests.length && window.location.hash === '#follow-requests') focusNext.current = 'title';
      setRows(page.requests); setTotal(page.total); setMore(page.has_more);
    }).catch(() => { if (live) toast.error(t('followUi.loadFailed')); });
    return () => { live = false; };
  // The first page loads once; the language must not load it again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Runs after React has drawn the rows. An animation frame can come before that, when there is nothing to focus yet.
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === null) return;
    if (target === 'title') heading.current?.scrollIntoView({ block: 'start' });
    const items = list.current?.children;
    const row = target !== 'title' && items ? items[Math.min(target, items.length - 1)] : undefined;
    (row?.querySelector('button') ?? heading.current)?.focus();
  }, [rows]);

  const loadMore = async () => {
    setBusy(true);
    try {
      const page = await followRequests(rows[rows.length - 1]);
      setRows((prev) => [...prev, ...page.requests.filter((r) => !prev.some((p) => p.id === r.id))]);
      setTotal(page.total); setMore(page.has_more);
    } catch { toast.error(t('followUi.loadFailed')); }
    setBusy(false);
  };

  const answer = async (request: FollowRequest, accept: boolean) => {
    const at = rows.findIndex((r) => r.id === request.id);
    setBusy(true);
    try {
      const waiting = await answerFollowRequest(request.user_id, accept);
      // The pressed button goes away: keep keyboard and screen reader users in the list.
      focusNext.current = at;
      setRows((prev) => prev.filter((r) => r.id !== request.id));
      setTotal((n) => Math.max(0, n - 1));
      if (!waiting) toast.info(t('followUi.gone'));
      else toast.success(t(accept ? 'followUi.accepted' : 'followUi.declined', { name: request.display_name || t('followUi.someone') }));
    } catch { toast.error(t('followUi.answerFailed')); }
    setBusy(false);
  };

  if (!rows.length && !more) return null;
  const button = 'min-h-11 rounded-full px-4 text-xs font-semibold transition-colors aria-disabled:opacity-60';
  return (
    <section id="follow-requests" className="mb-6 scroll-mt-20" aria-labelledby="follow-requests-title">
      <div className="mb-3 flex items-center gap-2 px-1">
        <Users className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 id="follow-requests-title" ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">{t('followUi.requestsTitle')}</h2>
        <span className="text-xs text-muted-foreground">({total})</span>
      </div>
      <ul ref={list} className="space-y-2">
        {rows.map((r) => {
          const name = r.display_name || t('followUi.someone');
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/50 bg-card p-3">
              <Link href={`/profile/${r.user_id}?view=personal`} className="min-w-0 flex-1 basis-40 rounded-lg">
                <UserIdentity size="sm" displayName={name} avatarUrl={r.avatar_url} isVerified={Boolean(r.is_verified)} />
              </Link>
              <div className="flex gap-2">
                <button type="button" aria-disabled={busy} aria-label={t('followUi.acceptName', { name })}
                  onClick={() => { if (!busy) void answer(r, true); }}
                  className={`${button} bg-primary text-white hover:bg-primary-hover`}>{t('followUi.accept')}</button>
                <button type="button" aria-disabled={busy} aria-label={t('followUi.declineName', { name })}
                  onClick={() => { if (!busy) void answer(r, false); }}
                  className={`${button} border border-border hover:bg-secondary`}>{t('followUi.decline')}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {more && (
        <button type="button" aria-disabled={busy} onClick={() => { if (!busy) void loadMore(); }}
          className="mt-2 min-h-11 w-full rounded-xl text-xs font-medium text-primary hover:bg-primary-subtle">{t('followUi.showMore')}</button>
      )}
    </section>
  );
}
