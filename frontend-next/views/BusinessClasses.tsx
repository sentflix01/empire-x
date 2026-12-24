'use client';
/**
 * BusinessClasses — the owner's Classes page (/business/classes). Education
 * audit F-002/F-003 (owner decision 9 Dec 2026; flag class_enrolment).
 * Builder A.
 *
 * Courses and classes with a start date, days and times, a price (or free)
 * and a class size. Under each class: places taken, places left and how many
 * are on the waiting list. Learners enrol on the site's "Classes & courses"
 * section; enrolments are confirmed, and waiting-list places offered, on the
 * Orders page.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/billing';
import LoadingState from '@/components/ui/LoadingState';
import '@/lib/english/classes';
import { GraduationCap, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { entities, type Business } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { createClass, listClasses, removeClass, updateClass, type ClassInput, type SchoolClass } from '@/lib/api/classes';
import { classPrice } from '@/lib/education';
import { addDays, formatDay, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ErrorState from '@/components/ui/ErrorState';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';

const EMPTY = { name: '', description: '', starts_on: addDays(todayDay(), 14), schedule_text: '', weeks: '', price: '', is_free: false, capacity: '12', for_children: false };
type ClassForm = typeof EMPTY;

const toClassInput = (f: ClassForm): ClassInput => ({
  name: f.name.trim(), description: f.description.trim() || null, starts_on: f.starts_on, schedule_text: f.schedule_text.trim() || null,
  weeks: f.weeks ? Number(f.weeks) : null, is_free: f.is_free, price: f.is_free ? null : Number(f.price),
  capacity: Number(f.capacity), for_children: f.for_children,
});

const area = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm';

function ClassEditor({ initial, saving, onSave, onCancel }: { initial: ClassForm; saving: boolean; onSave: (f: ClassForm) => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const [f, setF] = useState(initial);
  const valid = !!f.name.trim() && !!f.starts_on && (f.is_free || Number(f.price) > 0)
    && Number.isInteger(Number(f.capacity)) && Number(f.capacity) >= 1 && Number(f.capacity) <= 500
    && (!f.weeks || (Number(f.weeks) >= 1 && Number(f.weeks) <= 104));
  const set = (k: keyof ClassForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="space-y-3 rounded-2xl border border-border/50 bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave(f); }}>
      <div className="space-y-1">
        <Label htmlFor="class-name">{t('classes.name')}</Label>
        <Input id="class-name" value={f.name} maxLength={120} placeholder={t('classes.namePh')} onChange={set('name')} className="h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="class-start">{t('classes.startsOn')}</Label>
          <Input id="class-start" type="date" min={todayDay()} max={addDays(todayDay(), 365)} value={f.starts_on} onChange={set('starts_on')} className="h-11" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="class-weeks">{t('classes.weeks')}</Label>
          <Input id="class-weeks" type="number" inputMode="numeric" min={1} max={104} value={f.weeks} placeholder="8" onChange={set('weeks')} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="class-schedule">{t('classes.schedule')}</Label>
        <Input id="class-schedule" value={f.schedule_text} maxLength={200} placeholder={t('classes.schedulePh')} onChange={set('schedule_text')} className="h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="class-price">{t('ownerPages.priceEtb')}</Label>
          <Input id="class-price" type="number" inputMode="decimal" min={1} value={f.is_free ? '' : f.price} disabled={f.is_free} onChange={set('price')} className="h-11" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_free} onChange={(e) => setF({ ...f, is_free: e.target.checked })} /> {t('common.free')}</label>
        </div>
        <div className="space-y-1">
          <Label htmlFor="class-capacity">{t('classes.size')}</Label>
          <Input id="class-capacity" type="number" inputMode="numeric" min={1} max={500} value={f.capacity} onChange={set('capacity')} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="class-desc">{t('ownerPages.fewWords')}</Label>
        <textarea id="class-desc" rows={2} maxLength={1000} value={f.description} placeholder={t('classes.descPh')} onChange={set('description')} className={area} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={f.for_children} onChange={(e) => setF({ ...f, for_children: e.target.checked })} />
        <span>{t('classes.forChildren')}</span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid || saving} className="rounded-full">{saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : t('classes.save')}</Button>
        <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>{t('common.cancel')}</Button>
      </div>
    </form>
  );
}

export default function BusinessClasses() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const params = useSearchParams();
  const on = useFeatureFlag('class-enrolment', true);
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  // A failed load shows an error with Retry, not "add a business first" (audit NB-324).
  const [bizLoadFailed, setBizLoadFailed] = useState(false);
  const [bizAttempt, setBizAttempt] = useState(0);
  const [businessId, setBusinessId] = useState('');
  const plan = usePlanFeatures(businessId || null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    entities.Business.filter({ owner_id: user.id }).then((list) => {
      setBusinesses(list);
      const wanted = params?.get('business');
      setBusinessId(String((list.find((b) => String(b.id) === wanted) ?? list[0])?.id ?? ''));
    }).catch(() => setBizLoadFailed(true));
  }, [user?.id, params, bizAttempt]);

  const load = useCallback(async () => {
    if (!businessId || !on) return;
    try { setClasses(await listClasses(businessId)); } catch { toast.error(t('classes.loadFailed')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a language change must not reload the list
  }, [businessId, on]);
  useEffect(() => { void load(); }, [load]);

  const save = async (f: ClassForm) => {
    setSaving(true);
    try {
      if (editing === 'new') await createClass(businessId, toClassInput(f));
      else if (editing) await updateClass(businessId, editing, toClassInput(f));
      setEditing(null); toast.success(t('classes.saved')); await load();
    } catch (err) { toast.error((err as { error?: string })?.error || t('classes.saveFailed')); } finally { setSaving(false); }
  };

  if (!on) return <p className="max-w-xl mx-auto py-12 text-center text-sm text-muted-foreground">{t('classes.unavailable')}</p>;
  if (bizLoadFailed) return <ErrorState message={t('ownerPages.businessesFailed')} onRetry={() => { setBizLoadFailed(false); setBusinesses(null); setBizAttempt((n) => n + 1); }} retryLabel={t('common.retry')} />;
  if (businesses === null) return <LoadingState />;
  if (!businesses.length) {
    return (
      <div className="max-w-xl mx-auto text-center space-y-3 py-12">
        <h1 className="font-display text-2xl font-bold">{t('classes.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('classes.needBusiness')}</p>
        <Link href="/business/create" className="text-primary font-medium">{t('ownerPages.createBusiness')}</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold">{t('classes.title')}</h1>
          <p className="text-sm text-muted-foreground mt-0.5"><Trans i18nKey="classes.intro" components={{ a: <Link href="/orders" className="text-primary underline-offset-4 hover:underline" /> }} /></p>
        </div>
        {businesses.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="classes-business">{t('ownerPages.business')}</Label>
            <select id="classes-business" value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-2 text-sm">
              {businesses.map((b) => <option key={String(b.id)} value={String(b.id)}>{b.business_name}</option>)}
            </select>
          </div>
        )}
      </div>
      {plan.bookingClosed('classes') && <PlanNote text={t('billing.toolNeeds.bookings')} tier="pro" businessId={businessId} testId="bookings-plan-note" />}

      {editing === 'new'
        ? <ClassEditor initial={EMPTY} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
        : <Button onClick={() => setEditing('new')} className="rounded-full"><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> {t('classes.add')}</Button>}

      {classes.length === 0 && editing !== 'new' && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t('classes.empty')}</p>
      )}

      <ul className="space-y-3">
        {classes.map((c) => (
          <li key={c.id} data-testid="owner-class" className="rounded-2xl border border-border/50 bg-card p-4 space-y-2">
            {editing === c.id ? (
              <ClassEditor saving={saving} onSave={save} onCancel={() => setEditing(null)} initial={{
                name: c.name, description: c.description ?? '', starts_on: c.starts_on, schedule_text: c.schedule_text ?? '', weeks: c.weeks ? String(c.weeks) : '',
                price: c.price ? String(c.price) : '', is_free: c.is_free, capacity: String(c.capacity), for_children: c.for_children,
              }} />
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <GraduationCap className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="font-semibold truncate">{c.name}{!c.active && <span className="ml-2 text-xs font-normal text-muted-foreground">{t('ownerPages.hidden')}</span>}{c.for_children && <span className="ml-2 text-xs font-normal text-muted-foreground">{t('classes.children')}</span>}</h2>
                    <p className="text-sm text-muted-foreground">{t('classes.starts', { date: formatDay(c.starts_on) })}{c.schedule_text ? ` · ${c.schedule_text}` : ''}{c.weeks ? ` · ${t('classes.weeksCount', { count: c.weeks })}` : ''} · {c.is_free ? t('common.free') : classPrice(c)}</p>
                    <p className="text-sm" data-testid="owner-class-seats"><Trans i18nKey="classes.seats" values={{ held: c.seats_held ?? 0, size: c.capacity, left: c.seats_left }} components={{ b: <strong /> }} />{c.waiting ? ` · ${t('classes.waiting', { n: c.waiting })}` : ''}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!c.active && <Button size="sm" variant="outline" className="rounded-full h-8" onClick={async () => { try { await updateClass(businessId, c.id, { active: true }); await load(); } catch { toast.error(t('classes.showFailed')); } }}>{t('ownerPages.showAgain')}</Button>}
                  <button type="button" onClick={() => setEditing(c.id)} className="rounded-full p-2 hover:bg-secondary" aria-label={t('ownerPages.edit', { name: c.name })}><Pencil className="w-4 h-4" /></button>
                  {c.active && <button type="button" className="rounded-full p-2 hover:bg-secondary" aria-label={t('ownerPages.remove', { name: c.name })} onClick={async () => {
                    if (!(await confirmAction({ title: tx('confirmDialog.removeClass.title', 'Remove “{{name}}”?', { name: c.name }), description: tx('confirmDialog.removeClass.body', 'Classes with enrolments are hidden from your site instead.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
                    try { const r = await removeClass(businessId, c.id); toast.success(r.hidden ? t('classes.hiddenKept') : t('classes.removed')); await load(); } catch { toast.error(t('classes.removeFailed')); }
                  }}><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
