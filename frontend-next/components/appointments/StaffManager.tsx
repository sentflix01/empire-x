'use client';
/**
 * StaffManager — on Edit Business, the people clients can choose when they
 * book (Beauty & Personal Care audit F-003; flag appointment_staff). Builder A.
 * A display name only (a first name is enough), the services each person
 * does, and optionally their own days and hours (otherwise the booking hours).
 */
import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';
import HoursField from '@/components/showroom/HoursField';
import { WEEK, type DayHours } from '@/lib/openingHours';
import { createStaff, deleteStaff, listStaff, updateStaff, type AppointmentService, type AvailabilityRule, type StaffMember } from '@/lib/api/appointments';

/** WEEK is Monday-first; the server's weekday is 0 = Sunday. */
const toWeekday = (i: number) => (i + 1) % 7;
const weekFromRules = (rules: AvailabilityRule[]): DayHours[] | null => (rules.length
  ? WEEK.map((day, i) => { const r = rules.find((x) => x.weekday === toWeekday(i)); return r ? { day, open: true, from: r.from, to: r.to } : { day, open: false, from: '09:00', to: '18:00' }; })
  : null);
const rulesFromWeek = (week: DayHours[] | null): AvailabilityRule[] => (week ?? []).flatMap((d, i) => (d.open && d.to > d.from ? [{ weekday: toWeekday(i), from: d.from, to: d.to }] : []));

export default function StaffManager({ businessId, services }: { businessId: string; services: AppointmentService[] }) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const { t } = useTranslation();
  // People already listed stay bookable; adding someone needs the plan.
  const locked = usePlanFeatures(businessId).locked('staff_booking');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [week, setWeek] = useState<DayHours[] | null>(null);

  useEffect(() => {
    let live = true;
    listStaff(businessId).then((list) => { if (live) setStaff(list); }).catch(() => undefined);
    return () => { live = false; };
  }, [businessId]);

  const replace = (p: StaffMember) => setStaff((list) => list.map((x) => (x.id === p.id ? p : x)));

  const add = async () => {
    setBusy(true);
    try {
      const p = await createStaff(businessId, { display_name: name.trim(), service_ids: services.filter((s) => s.active).map((s) => s.id) });
      setStaff((list) => [...list, p]);
      setName('');
      toast.success(`${p.display_name} can now be booked`);
    } catch (err) { toast.error((err as { error?: string })?.error ?? 'Could not add this person'); }
    finally { setBusy(false); }
  };

  const toggleService = async (p: StaffMember, serviceId: string) => {
    const ids = p.service_ids.includes(serviceId) ? p.service_ids.filter((id) => id !== serviceId) : [...p.service_ids, serviceId];
    try { replace(await updateStaff(businessId, p.id, { service_ids: ids })); } catch { toast.error('Could not save'); }
  };

  const saveHours = async (p: StaffMember) => {
    try { replace(await updateStaff(businessId, p.id, { rules: rulesFromWeek(week) })); setEditing(null); toast.success('Hours saved'); }
    catch (err) { toast.error((err as { error?: string })?.error ?? 'Could not save the hours'); }
  };

  const remove = async (p: StaffMember) => {
    try {
      await deleteStaff(businessId, p.id);
      // Someone with bookings is hidden, not deleted, so they can be restored.
      setStaff((list) => list.map((x) => (x.id === p.id ? { ...x, active: false } : x)));
    } catch { toast.error('Could not remove this person'); }
  };

  const restore = async (p: StaffMember) => {
    try { replace(await updateStaff(businessId, p.id, { active: true })); toast.success(`${p.display_name} can be booked again`); }
    catch { toast.error('Could not restore this person'); }
  };

  return (
    <div className="space-y-2 border-t border-border/40 pt-4" data-testid="staff-manager">
      <h3 data-page-guide="biz-edit-staff" className="text-sm font-semibold flex items-center gap-2"><Users className="w-4 h-4" aria-hidden="true" /> Who clients can choose</h3>
      <p className="text-xs text-muted-foreground">Add the people who do your services. Clients pick a person or &quot;anyone available&quot;; each person has their own free times. Leave empty if clients don&apos;t choose.</p>
      <ul className="space-y-2">
        {staff.filter((p) => p.active).map((p) => (
          <li key={p.id} className="rounded-xl border border-border/50 p-2 text-sm space-y-2">
            <div className="flex items-center gap-2">
              <strong className="flex-1">{p.display_name}</strong>
              <button type="button" className="text-xs text-primary underline-offset-2 hover:underline" onClick={() => { setEditing(editing === p.id ? null : p.id); setWeek(weekFromRules(p.rules)); }}>
                {p.rules.length ? 'Own hours' : 'Booking hours'}
              </button>
              <button type="button" onClick={() => void remove(p)} className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${p.display_name}`}><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={`Services ${p.display_name} does`}>
              {services.filter((s) => s.active).map((s) => (
                <label key={s.id} className="flex items-center gap-1 rounded-full border border-border/60 px-2 py-1 text-xs">
                  <input type="checkbox" checked={p.service_ids.includes(s.id)} onChange={() => void toggleService(p, s.id)} /> {s.name}
                </label>
              ))}
            </div>
            {editing === p.id && (
              <div className="space-y-2">
                <HoursField id={`staff-hours-${p.id}`} value={week} onChange={setWeek} />
                <Button type="button" size="sm" className="rounded-full" onClick={() => void saveHours(p)}>Save {p.display_name}&apos;s hours</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {staff.some((p) => !p.active) && (
        <p className="text-xs text-muted-foreground" data-testid="staff-removed">
          Removed: {staff.filter((p) => !p.active).map((p, i) => (
            <React.Fragment key={p.id}>{i > 0 && ', '}{p.display_name} <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => void restore(p)}>Restore</button></React.Fragment>
          ))}
        </p>
      )}
      {locked ? <PlanNote text={t('billing.toolNeeds.staff')} tier="pro" businessId={businessId} testId="staff-plan-note" /> : (
      <div className="flex items-end gap-2">
        <div className="flex-1"><Label htmlFor="staff-name">Name clients see</Label><Input id="staff-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Hana" maxLength={60} className="mt-1 h-10" /></div>
        <Button type="button" variant="outline" className="rounded-full" onClick={add} disabled={busy || !name.trim()}><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add</Button>
      </div>
      )}
    </div>
  );
}
