'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { fromNow } from '@/lib/date';
import { devicePosition, getSharing, saveSharing, sendPlace, stopUpdating, type LocationAudience, type LocationSharing } from '@/lib/locationSharing';

const CHOICES: LocationAudience[] = ['private', 'friends', 'selected'];

/** Who can see my own location: nobody (default), all friends, or only the friends I pick. */
export default function LocationSharingSettings() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [saved, setSaved] = useState<LocationSharing | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<LocationAudience>('private');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const show = (data: LocationSharing) => {
    setSaved(data);
    setChoice(data.audience);
    setPicked(new Set(data.friends.filter((f) => f.selected).map((f) => f.user_id)));
  };
  useEffect(() => { getSharing().then(show).catch(() => setFailed(true)); }, []);

  if (failed) return <p role="alert" className="px-4 py-3 text-xs text-muted-foreground">{t('locationSharing.loadFailed')}</p>;
  if (!saved || !user) return <p className="px-4 py-3 text-xs text-muted-foreground">{t('locationSharing.loading')}</p>;

  const userId = String(user.id);
  const on = saved.audience !== 'private';
  const name = (friend: LocationSharing['friends'][number]) => friend.display_name || t('locationSharing.member');
  const viewers = saved.audience === 'friends' ? saved.friends : saved.audience === 'selected' ? saved.friends.filter((f) => f.selected) : [];

  /** The place comes first: if the browser refuses it, nothing changes. */
  const save = async (audience: LocationAudience, friendIds?: string[]) => {
    setBusy(true);
    try {
      if (audience === 'private') {
        show(await saveSharing('private'));
        stopUpdating(userId);
        toast.success(t('locationSharing.nowPrivate'));
        return;
      }
      let place = null;
      if (!saved.located_at) {
        try { place = await devicePosition(); }
        catch { setChoice(saved.audience); toast.error(t('locationSharing.blocked')); return; }
      }
      show(await saveSharing(audience, friendIds));
      if (place) {
        await sendPlace(userId, place);
        show(await getSharing());
      }
      toast.success(t('locationSharing.saved'));
    } catch {
      toast.error(t('locationSharing.saveFailed'));
      getSharing().then(show).catch(() => undefined); // show what the server has, never a guess
    } finally { setBusy(false); }
  };

  const updateNow = async () => {
    setBusy(true);
    try { await sendPlace(userId, await devicePosition(0)); show(await getSharing()); toast.success(t('locationSharing.updated')); }
    catch { toast.error(t('locationSharing.blocked')); }
    finally { setBusy(false); }
  };

  const choose = (next: LocationAudience) => {
    setChoice(next);
    if (next !== 'selected' && next !== saved.audience) void save(next);
  };
  const toggle = (id: string) => setPicked((now) => { const next = new Set(now); if (!next.delete(id)) next.add(id); return next; });
  const shown = saved.friends.filter((f) => name(f).toLowerCase().includes(search.trim().toLowerCase()));
  const unsaved = choice === 'selected' && (saved.audience !== 'selected'
    || picked.size !== viewers.length || viewers.some((f) => !picked.has(f.user_id)));

  return (
    <div className="px-4 py-3.5 space-y-3">
      <div role="status" className={`rounded-xl px-3 py-2.5 text-xs ${on ? 'bg-success-subtle text-success-subtle-foreground' : 'bg-secondary text-foreground'}`}>
        <p className="font-semibold">{t('locationSharing.whoNow')}</p>
        <p className="mt-0.5 break-words">
          {!on || (saved.audience === 'selected' && !viewers.length) ? t('locationSharing.nobody')
            : saved.audience === 'friends' ? t('locationSharing.allFriends', { count: viewers.length })
            : viewers.map(name).join(', ')}
        </p>
        {on && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2">
            {saved.located_at ? t('locationSharing.lastUpdate', { time: fromNow(saved.located_at) }) : t('locationSharing.noPlace')}
            <button type="button" onClick={updateNow} disabled={busy} className="min-h-8 font-semibold underline underline-offset-2 disabled:opacity-60">{t('locationSharing.updateNow')}</button>
          </p>
        )}
      </div>

      <fieldset disabled={busy} className="space-y-1">
        <legend className="text-sm font-semibold">{t('locationSharing.legend')}</legend>
        {CHOICES.map((value) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-secondary/40">
            <input type="radio" name="location-audience" value={value} checked={choice === value} onChange={() => choose(value)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{t(`locationSharing.${value}`)}</span>
              <span className="block text-xs text-muted-foreground">{t(`locationSharing.${value}Hint`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {choice === 'selected' && (saved.friends.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {t('locationSharing.noFriends')} <Link href="/friends" className="font-medium text-primary underline underline-offset-2">{t('locationSharing.findFriends')}</Link>
        </p>
      ) : (
        <fieldset disabled={busy} className="rounded-xl border border-border/60 p-3">
          <legend className="px-1 text-xs font-semibold">{t('locationSharing.pick')}</legend>
          {saved.friends.length > 8 && (
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('locationSharing.search')} placeholder={t('locationSharing.search')}
              className="mb-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
          )}
          <ul className="max-h-60 overflow-y-auto">
            {shown.map((friend) => (
              <li key={friend.user_id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm hover:bg-secondary/40">
                  <input type="checkbox" checked={picked.has(friend.user_id)} onChange={() => toggle(friend.user_id)} className="h-4 w-4 shrink-0 accent-primary" />
                  <span className="truncate">{name(friend)}</span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => save('selected', [...picked])} disabled={!unsaved || !picked.size}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t('locationSharing.savePicked', { count: picked.size })}
          </button>
          {unsaved && <p className="mt-1.5 text-xs text-muted-foreground">{t(picked.size ? 'locationSharing.notSaved' : 'locationSharing.pickOne')}</p>}
        </fieldset>
      ))}

      <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
        <li>{t('locationSharing.ruleArea')}</li>
        <li>{t('locationSharing.ruleOpen')}</li>
        <li>{t('locationSharing.ruleEnd')}</li>
        <li>{t('locationSharing.ruleBusiness')}</li>
      </ul>
    </div>
  );
}
