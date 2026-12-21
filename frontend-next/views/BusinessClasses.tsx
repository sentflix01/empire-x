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

const EMPTY = { name: '', description: '', starts_on: addDays(todayDay(), 14), schedule_text: '', weeks: '', price: '', is_free: false, capacity: '12', for_children: false };
type ClassForm = typeof EMPTY;

const toClassInput = (f: ClassForm): ClassInput => ({
  name: f.name.trim(), description: f.description.trim() || null, starts_on: f.starts_on, schedule_text: f.schedule_text.trim() || null,
  weeks: f.weeks ? Number(f.weeks) : null, is_free: f.is_free, price: f.is_free ? null : Number(f.price),
  capacity: Number(f.capacity), for_children: f.for_children,
});

const area = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm';

function ClassEditor({ initial, saving, onSave, onCancel }: { initial: ClassForm; saving: boolean; onSave: (f: ClassForm) => void; onCancel: () => void }) {
  const [f, setF] = useState(initial);
  const valid = !!f.name.trim() && !!f.starts_on && (f.is_free || Number(f.price) > 0)
    && Number.isInteger(Number(f.capacity)) && Number(f.capacity) >= 1 && Number(f.capacity) <= 500
    && (!f.weeks || (Number(f.weeks) >= 1 && Number(f.weeks) <= 104));
  const set = (k: keyof ClassForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="space-y-3 rounded-2xl border border-border/50 bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave(f); }}>
      <div className="space-y-1">
        <Label htmlFor="class-name">Class or course name</Label>
        <Input id="class-name" value={f.name} maxLength={120} placeholder="English for beginners" onChange={set('name')} className="h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="class-start">Starts on</Label>
          <Input id="class-start" type="date" min={todayDay()} max={addDays(todayDay(), 365)} value={f.starts_on} onChange={set('starts_on')} className="h-11" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="class-weeks">Weeks (optional)</Label>
          <Input id="class-weeks" type="number" inputMode="numeric" min={1} max={104} value={f.weeks} placeholder="8" onChange={set('weeks')} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="class-schedule">Days and times (optional)</Label>
        <Input id="class-schedule" value={f.schedule_text} maxLength={200} placeholder="Mon and Wed, 5:30 to 7 pm" onChange={set('schedule_text')} className="h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="class-price">Price (ETB)</Label>
          <Input id="class-price" type="number" inputMode="decimal" min={1} value={f.is_free ? '' : f.price} disabled={f.is_free} onChange={set('price')} className="h-11" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_free} onChange={(e) => setF({ ...f, is_free: e.target.checked })} /> Free</label>
        </div>
        <div className="space-y-1">
          <Label htmlFor="class-capacity">Class size</Label>
          <Input id="class-capacity" type="number" inputMode="numeric" min={1} max={500} value={f.capacity} onChange={set('capacity')} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="class-desc">A few words (optional)</Label>
        <textarea id="class-desc" rows={2} maxLength={1000} value={f.description} placeholder="Books included. Bring a notebook." onChange={set('description')} className={area} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={f.for_children} onChange={(e) => setF({ ...f, for_children: e.target.checked })} />
        <span>This class is for children. A parent or guardian enrols them and confirms they may share the child&apos;s first name and age.</span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid || saving} className="rounded-full">{saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : 'Save class'}</Button>
        <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function BusinessClasses() {
  const { user } = useAuth();
  const params = useSearchParams();
  const on = useFeatureFlag('class-enrolment', true);
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  // A failed load shows an error with Retry, not "add a business first" (audit NB-324).
  const [bizLoadFailed, setBizLoadFailed] = useState(false);
  const [bizAttempt, setBizAttempt] = useState(0);
  const [businessId, setBusinessId] = useState('');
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
    try { setClasses(await listClasses(businessId)); } catch { toast.error('Could not load your classes'); }
  }, [businessId, on]);
  useEffect(() => { void load(); }, [load]);

  const save = async (f: ClassForm) => {
    setSaving(true);
    try {
      if (editing === 'new') await createClass(businessId, toClassInput(f));
      else if (editing) await updateClass(businessId, editing, toClassInput(f));
      setEditing(null); toast.success('Class saved'); await load();
    } catch (err) { toast.error((err as { error?: string })?.error || 'Could not save the class'); } finally { setSaving(false); }
  };

  if (!on) return <p className="max-w-xl mx-auto py-12 text-center text-sm text-muted-foreground">Classes are not available right now.</p>;
  if (bizLoadFailed) return <ErrorState message="Your businesses could not be loaded. Check your connection and try again." onRetry={() => { setBizLoadFailed(false); setBusinesses(null); setBizAttempt((n) => n + 1); }} retryLabel="Retry" />;
  if (businesses === null) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" aria-label="Loading" /></div>;
  if (!businesses.length) {
    return (
      <div className="max-w-xl mx-auto text-center space-y-3 py-12">
        <h1 className="font-display text-2xl font-bold">Classes</h1>
        <p className="text-sm text-muted-foreground">Create your Business profile first, then add your classes.</p>
        <Link href="/business/create" className="text-primary font-medium">Create a business</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold">Classes</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Learners enrol on your site&apos;s &quot;Classes &amp; courses&quot; section. A paid place is held for 7 days (never past the start) while you confirm; when a class is full, learners join the waiting list. Confirm enrolments and offer freed places on <Link href="/orders" className="text-primary underline-offset-4 hover:underline">Orders</Link>.</p>
        </div>
        {businesses.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="classes-business">Business</Label>
            <select id="classes-business" value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-2 text-sm">
              {businesses.map((b) => <option key={String(b.id)} value={String(b.id)}>{b.business_name}</option>)}
            </select>
          </div>
        )}
      </div>

      {editing === 'new'
        ? <ClassEditor initial={EMPTY} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
        : <Button onClick={() => setEditing('new')} className="rounded-full"><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add a class</Button>}

      {classes.length === 0 && editing !== 'new' && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No classes yet. Add a class with its start date and class size.</p>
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
                    <h2 className="font-semibold truncate">{c.name}{!c.active && <span className="ml-2 text-xs font-normal text-muted-foreground">(hidden)</span>}{c.for_children && <span className="ml-2 text-xs font-normal text-muted-foreground">(children)</span>}</h2>
                    <p className="text-sm text-muted-foreground">Starts {formatDay(c.starts_on)}{c.schedule_text ? ` · ${c.schedule_text}` : ''}{c.weeks ? ` · ${c.weeks} week${c.weeks === 1 ? '' : 's'}` : ''} · {classPrice(c)}</p>
                    <p className="text-sm" data-testid="owner-class-seats">{c.seats_held ?? 0} of {c.capacity} places taken · <strong>{c.seats_left} left</strong>{c.waiting ? ` · ${c.waiting} on the waiting list` : ''}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!c.active && <Button size="sm" variant="outline" className="rounded-full h-8" onClick={async () => { try { await updateClass(businessId, c.id, { active: true }); await load(); } catch { toast.error('Could not show the class again'); } }}>Show again</Button>}
                  <button type="button" onClick={() => setEditing(c.id)} className="rounded-full p-2 hover:bg-secondary" aria-label={`Edit ${c.name}`}><Pencil className="w-4 h-4" /></button>
                  {c.active && <button type="button" className="rounded-full p-2 hover:bg-secondary" aria-label={`Remove ${c.name}`} onClick={async () => {
                    if (!(await confirmAction({ title: tx('confirmDialog.removeClass.title', 'Remove “{{name}}”?', { name: c.name }), description: tx('confirmDialog.removeClass.body', 'Classes with enrolments are hidden from your site instead.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
                    try { const r = await removeClass(businessId, c.id); toast.success(r.hidden ? 'Hidden from your site (it has enrolments)' : 'Class removed'); await load(); } catch { toast.error('Could not remove the class'); }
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
