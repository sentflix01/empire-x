'use client';
/**
 * VisitFields — where to come (area and a landmark), what needs doing and
 * "urgent" for a home visit; the kind of place and rooms for cleaning
 * (Construction & Trade audit F-006, F-009). JobFields — the site, size,
 * floors, drawings and an optional site visit for a building quote (F-002);
 * what to power, the bill, backup hours and the roof for solar, with an
 * estimate only (F-007); the kind of site, guards and shifts for security (F-009).
 * Builder A. Kept only for the job: no exact address, no ID numbers.
 */
import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  CLEANING_TYPES, GUARD_SHIFTS, GUARD_SITES, PLACE_KINDS, PLAN_STATUSES, ROOF_KINDS, SOLAR_LOADS, solarEstimate,
  type Job, type JobMode, type Visit,
} from '@/lib/construction';

const select = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm';
const addis = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

export function VisitFields({ value, onChange, businessType, idPrefix = 'visit' }: { value: Visit; onChange: (v: Visit) => void; businessType?: string | null; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const cleaning = CLEANING_TYPES.has(businessType ?? '');
  return (
    <fieldset className="space-y-3" data-testid="visit-fields">
      <legend className="text-sm font-medium">Where we come and what needs doing</legend>
      <div><Label htmlFor={id('area')}>Area or sub-city</Label><Input id={id('area')} value={value.area} maxLength={120} placeholder="For example: Bole, Woreda 3" onChange={(e) => onChange({ ...value, area: e.target.value })} className="mt-1 h-11" /></div>
      <div>
        <Label htmlFor={id('landmark')}>Landmark (optional)</Label>
        <Input id={id('landmark')} value={value.landmark} maxLength={200} placeholder="For example: behind Edna Mall, blue gate" aria-describedby={id('landmark-hint')} onChange={(e) => onChange({ ...value, landmark: e.target.value })} className="mt-1 h-11" />
        <p id={id('landmark-hint')} className="mt-1 text-xs text-muted-foreground">Used only for this job. Share the exact house number by phone if you prefer.</p>
      </div>
      <div><Label htmlFor={id('job')}>What needs doing?</Label><textarea id={id('job')} value={value.job} maxLength={500} rows={2} placeholder={cleaning ? 'For example: move-out clean, windows included' : 'For example: water leaking under the kitchen sink'} onChange={(e) => onChange({ ...value, job: e.target.value })} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
      {cleaning && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor={id('place')}>Place</Label>
            <select id={id('place')} value={value.placeKind} onChange={(e) => onChange({ ...value, placeKind: e.target.value })} className={select}>
              <option value="">Choose…</option>
              {PLACE_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor={id('rooms')}>Rooms</Label>
            <select id={id('rooms')} value={value.rooms} onChange={(e) => onChange({ ...value, rooms: e.target.value })} className={select}>
              <option value="">Choose…</option>
              {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={value.urgent} onChange={(e) => onChange({ ...value, urgent: e.target.checked })} /> It is urgent</label>
    </fieldset>
  );
}

export function JobFields({ value, onChange, mode, idPrefix = 'job' }: { value: Job; onChange: (j: Job) => void; mode: JobMode; idPrefix?: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const set = (k: keyof Job) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value });
  const site = (
    <div className="sm:col-span-2"><Label htmlFor={id('site')}>{mode === 'guards' ? 'Where are the guards needed?' : mode === 'solar' ? 'Where does the system go?' : 'Where is the site?'}</Label><Input id={id('site')} value={value.siteArea} maxLength={120} placeholder="Area or sub-city, for example: Ayat" onChange={set('siteArea')} className="mt-1 h-11" /></div>
  );
  if (mode === 'project') {
    return (
      <fieldset className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2" data-testid="project-fields">
        <legend className="text-sm font-medium sm:col-span-2">About the project</legend>
        {site}
        <div><Label htmlFor={id('size')}>Size in m² (optional)</Label><Input id={id('size')} type="number" inputMode="numeric" min={1} max={1000000} value={value.size} onChange={set('size')} className="mt-1 h-11" /></div>
        <div>
          <Label htmlFor={id('floors')}>Floors (optional)</Label>
          <select id={id('floors')} value={value.floors} onChange={set('floors')} className={select}>
            <option value="">Choose…</option>
            {Array.from({ length: 31 }, (_, i) => i).map((n) => <option key={n} value={n}>{n === 0 ? 'Ground only (G+0)' : `G+${n}`}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor={id('plans')}>Drawings and permit (optional)</Label>
          <select id={id('plans')} value={value.plans} onChange={set('plans')} className={select}>
            <option value="">Choose…</option>
            {PLAN_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={value.siteVisit} onChange={(e) => onChange({ ...value, siteVisit: e.target.checked })} /> Ask for a site visit</label>
        {value.siteVisit && <div className="sm:col-span-2"><Label htmlFor={id('visit')}>Preferred day</Label><Input id={id('visit')} type="date" min={addis(0)} max={addis(60)} value={value.siteVisitDate} onChange={set('siteVisitDate')} className="mt-1 h-11" /></div>}
      </fieldset>
    );
  }
  if (mode === 'solar') {
    const hours = value.hours ? Number(value.hours) : null;
    const est = value.loads.length ? solarEstimate(value.loads, hours) : null;
    const toggle = (l: string) => onChange({ ...value, loads: value.loads.includes(l) ? value.loads.filter((x) => x !== l) : [...value.loads, l] });
    return (
      <fieldset className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2" data-testid="solar-fields">
        <legend className="text-sm font-medium sm:col-span-2">About the system</legend>
        {site}
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">What should it power?</legend>
          <div className="mt-1 grid grid-cols-2 gap-1">
            {SOLAR_LOADS.map((l) => <label key={l} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={value.loads.includes(l)} onChange={() => toggle(l)} /> {l}</label>)}
          </div>
        </fieldset>
        <div><Label htmlFor={id('bill')}>Electricity bill per month, ETB (optional)</Label><Input id={id('bill')} type="number" inputMode="numeric" min={0} value={value.bill} onChange={set('bill')} className="mt-1 h-11" /></div>
        <div>
          <Label htmlFor={id('hours')}>Backup hours (optional)</Label>
          <select id={id('hours')} value={value.hours} onChange={set('hours')} className={select}>
            <option value="">Choose…</option>
            {[2, 4, 6, 8, 12, 24].map((n) => <option key={n} value={n}>{n} hours</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor={id('roof')}>Roof (optional)</Label>
          <select id={id('roof')} value={value.roof} onChange={set('roof')} className={select}>
            <option value="">Choose…</option>
            {ROOF_KINDS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        {est && (
          <p className="text-xs text-muted-foreground sm:col-span-2" data-testid="solar-estimate">
            Estimate only: about {est.kw[0]}–{est.kw[1]} kW of panels and {est.kwh[0]}–{est.kwh[1]} kWh of battery. The installer confirms the size after a site visit.
          </p>
        )}
      </fieldset>
    );
  }
  return (
    <fieldset className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2" data-testid="guard-fields">
      <legend className="text-sm font-medium sm:col-span-2">About the guarding</legend>
      {site}
      <div>
        <Label htmlFor={id('kind')}>Kind of site</Label>
        <select id={id('kind')} value={value.siteKind} onChange={set('siteKind')} className={select}>
          <option value="">Choose…</option>
          {GUARD_SITES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div>
        <Label htmlFor={id('guards')}>Guards</Label>
        <select id={id('guards')} value={value.guards} onChange={set('guards')} className={select}>
          <option value="">Choose…</option>
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={id('shifts')}>Shifts</Label>
        <select id={id('shifts')} value={value.shifts} onChange={set('shifts')} className={select}>
          <option value="">Choose…</option>
          {GUARD_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
